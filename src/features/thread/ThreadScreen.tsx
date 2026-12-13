import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListViewToken,
} from 'react-native';
import { useMMKVString } from 'react-native-mmkv';
import Animated, {
  LayoutAnimationConfig,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Post } from 'scubatalk-client';
import { ago, idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import { markReadInCache, patchThread, useThread, useThreadOp } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useCanWrite, useSession } from '@/sdk/session';
import { ss } from '@/features/search/strings';
import { s, st as strings } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  ActionSheet,
  Button,
  ease,
  EmptyState,
  fadeIn,
  fadeOut,
  Icon,
  IconButton,
  ms,
  PrefixChip,
  popIn,
  ScreenHeader,
  type SheetAction,
  Skeleton,
  Text,
} from '@/ui';
import { toggleBookmark } from '@/features/bookmarks/queries';
import { Composer } from '@/features/composer/ComposerScreen';
import { PostActions } from '@/features/safety/PostActions';
import { storage } from '@/services/storage';
import { progress, type Row, rowKey, threadRows, threadTotal } from './layout';
import { PollCard } from './PollCard';
import { PostCard } from './PostCard';
import { hasDraft, replyDraftKey } from './quote';
import { QuoteSheet } from './QuoteSheet';
import { sThread } from './strings';
import { cachedWatchEmail } from './watch';
import { WhoReacted } from './WhoReacted';

/**
 * A thread, read the way forums do it (Discourse, XenForo): it opens at the first unread post (or the
 * linked one), with the first post above as a short preview and a gap row for the posts in between.
 * A thin bar under the header and the "#n of N" pill show how far down you are; the pill jumps to the
 * first unread post, the latest post or the start.
 */
export function ThreadScreen() {
  const t = useTheme();
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { loggedIn } = useSession();
  const write = useCanWrite();
  const p = useLocalSearchParams<{ id: string; unread?: string; page?: string; post?: string }>();
  const id = idParam(p.id);
  const start = useMemo(
    () => ({ unread: p.unread === '1', page: idParam(p.page) || undefined, post: idParam(p.post) || undefined }),
    [p.unread, p.page, p.post],
  );
  const startKey = `${start.unread}:${start.page}:${start.post}`;
  const q = useThread(id, start);
  const list = useRef<FlatList<Row>>(null);
  // Until this time, pin to the end while "latest" pages arrive and rows measure; any drag releases it.
  const wantEnd = useRef(0);
  const retries = useRef(0);
  const [actionsFor, setActionsFor] = useState<Post | null>(null);
  const [reactionsFor, setReactionsFor] = useState<number | null>(null);
  const [quoteFor, setQuoteFor] = useState<Post | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  // The reply composer, drawn over this screen (not the /compose route) so the thread above a half-height
  // sheet still scrolls. `n` mounts it fresh each time: it reads the saved draft (and any quote) on mount.
  const [composing, setComposing] = useState<{ n: number; quote?: number; quoteName?: string } | null>(null);
  const reply = (q?: { quote: number; quoteName: string }) => setComposing({ n: Date.now(), ...q });
  const { height: winH } = useWindowDimensions();
  const [watchBusy, setWatchBusy] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Email state set here, per thread; otherwise what the cached watched list says (undefined: unknown).
  const [emailSet, setEmailSet] = useState<{ id: number; email: boolean }>();
  const setWatch = async (threadId: number, on: boolean, email = false) => {
    if (!guardWrite()) return;
    setWatchBusy(true);
    try {
      await (on ? db.threads.watch(threadId, { email }) : db.threads.unwatch(threadId));
      patchThread(threadId, (pg) => ({ ...pg, watched: on }));
      setEmailSet({ id: threadId, email: on && email });
      void queryClient.invalidateQueries({ queryKey: ['watched'] });
      void queryClient.invalidateQueries({ queryKey: ['feed', 'watched'] });
    } catch (e) {
      Alert.alert(strings.thread.watchFailed, errorMessage(e));
    } finally {
      setWatchBusy(false);
    }
  };

  const pages = useMemo(() => q.data?.pages ?? [], [q.data]);
  const first = pages[0];
  const last = pages.at(-1);
  const threadId = first?.id ?? id;
  const watchEmail = emailSet?.id === threadId ? emailSet.email : cachedWatchEmail(threadId);
  const watchActions: SheetAction[] = !first
    ? []
    : first.watched
      ? [
          ...(watchEmail !== true
            ? [{ icon: 'messages' as const, label: sThread.emailOn, run: () => void setWatch(first.id, true, true) }]
            : []),
          ...(watchEmail !== false
            ? [{ icon: 'watch' as const, label: sThread.emailOff, run: () => void setWatch(first.id, true, false) }]
            : []),
          { icon: 'close', label: sThread.unwatch, destructive: true, run: () => void setWatch(first.id, false) },
        ]
      : [
          { icon: 'watch', label: sThread.watchAlerts, run: () => void setWatch(first.id, true, false) },
          { icon: 'messages', label: sThread.watchEmail, run: () => void setWatch(first.id, true, true) },
        ];
  const focusPostId = pages.find((x) => x.focusPostId)?.focusPostId;

  // Where this opening landed (first unread or linked post), taken once from fresh data: the posts before
  // it on its page wait behind the gap row, so the thread opens right there with no scrolling. Cached data
  // from an earlier visit may point elsewhere, so a stale cache waits for the refetch.
  // `end`: an unread opening with nothing unread (the site sent it to the latest post): show the last page
  // and scroll to its end, rather than one post behind a gap. `top`: "Jump to start" read from the top.
  const [landing, setLanding] = useState<{ key: string; cut?: number; end?: boolean; top?: boolean }>();
  const landed = landing?.key === startKey;
  if (!landed && q.data && !q.isFetching) {
    const posts = pages.flatMap((pg) => pg.items);
    // The site names the post in its redirect; if it didn't, an unread opening lands on the first unread post.
    const focus = focusPostId ?? (start.unread ? posts.find((x) => x.unread && x.position !== 1)?.id : undefined);
    const caughtUp = start.unread && !posts.find((x) => x.id === focus)?.unread;
    setLanding({ key: startKey, cut: caughtUp ? undefined : focus, end: caughtUp });
  }
  useEffect(() => {
    if (landing?.end) wantEnd.current = Date.now() + 3000;
  }, [landing]);
  const needsLanding = start.unread || !!start.post;
  const cut = landed ? landing.cut : undefined;

  // Post #1 isn't on later pages: fetch it on its own so the thread always starts with it.
  const hasOp = pages.some((pg) => pg.items.some((x) => x.position === 1));
  const opWanted = !!first && first.page > 1 && !hasOp;
  const opQ = useThreadOp(threadId, opWanted);
  // A placeholder holds the first post's place while it loads; if it can't load, the thread starts at the gap.
  const opWaiting = opWanted && opQ.isPending;
  // Came for a later post (unread, a link, a page): the first post stays a preview until tapped.
  const collapseOp = (needsLanding || (start.page ?? 1) > 1) && !landing?.top;
  const { rows, hidden, op } = useMemo(() => {
    const r = threadRows({ pages, op: opQ.data, cut, collapseOp });
    return opWaiting ? r : { ...r, rows: r.rows.filter((x) => x.kind !== 'op-loading') };
  }, [pages, opQ.data, opWaiting, cut, collapseOp]);
  // Locked thread, or an account still awaiting approval: the site offers no reply box.
  const cantReply = loggedIn && ((!!first && !first.canReply) || !write.ok);
  const [draftRaw] = useMMKVString(replyDraftKey(threadId), storage);
  const draft = loggedIn && !cantReply && hasDraft(draftRaw);

  // Where the reader is: the top post on screen (past the first post's preview), and whether the thread's
  // last post is in view.
  const [view, setView] = useState<{ top?: number; lastId?: number }>({});
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const posts = viewableItems.flatMap((v) => {
      const r = v.item as Row | undefined;
      return r?.kind === 'post' ? [r] : [];
    });
    const top = posts.find((r) => !r.collapsed) ?? posts[0];
    const next = { top: top?.post.position, lastId: posts.at(-1)?.post.id };
    setView((v) => (v.top === next.top && v.lastId === next.lastId ? v : next));
  }, []);
  const total = threadTotal(pages);
  const lastRow = rows.at(-1);
  const atEnd = !!last && last.page >= last.totalPages && lastRow?.kind === 'post' && view.lastId === lastRow.post.id;
  const here = atEnd && total?.exact ? total.n : (view.top ?? 1);
  const multiPage = !!last && last.totalPages > 1;

  // Reaching the end reads the thread: clear its New badge in the lists behind (the site already has).
  useEffect(() => {
    if (atEnd) markReadInCache(threadId, ['forum', 'feed', 'watched']);
  }, [atEnd, threadId]);

  const firstUnread = rows.findIndex((r) => r.kind === 'post' && !r.collapsed && r.post.unread);
  const scrollTo = (index: number) => {
    retries.current = 0;
    wantEnd.current = 0;
    list.current?.scrollToIndex({ index, viewPosition: 0, animated: true });
  };
  const reveal = () => setLanding({ key: startKey, cut: undefined });
  const showEarlier = () => (hidden > 0 ? reveal() : void q.fetchPreviousPage());
  const toStart = () => {
    if (first?.page === 1) {
      setLanding({ key: startKey, top: true });
      wantEnd.current = 0;
      list.current?.scrollToOffset({ offset: 0, animated: true });
    } else router.setParams({ id: String(threadId), page: '1', unread: undefined, post: undefined });
  };
  const toLatest = async () => {
    if (!last) return;
    wantEnd.current = Date.now() + 8000;
    if (last.totalPages - last.page > 2) {
      // ponytail: far from the end, reopen at the last page ("Show earlier" pages back) instead of fetching every page.
      router.setParams({ id: String(last.id), page: String(last.totalPages), unread: undefined, post: undefined });
      return;
    }
    list.current?.scrollToEnd();
    let r: { hasNextPage: boolean; isError: boolean } = q;
    while (r.hasNextPage && !r.isError) r = await q.fetchNextPage();
    list.current?.scrollToEnd();
  };
  // A quoted post on screen: scroll to it. Not loaded (or waiting behind the gap): open it on its own
  // page, on top of this one, so Back returns to where you were reading.
  const quote = (postId: number) => {
    const i = rows.findIndex((r) => r.kind === 'post' && r.post.id === postId);
    if (i >= 0) scrollTo(i);
    else router.push({ pathname: '/thread/[id]', params: { id: threadId, post: postId } });
  };

  const header = first && (
    <View style={sty.head}>
      <View style={sty.crumbs}>
        {!!first.forum && (
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.push({ pathname: '/forum/[id]', params: { id: first.forum!.id, title: first.forum!.title } })
            }
            hitSlop={8}
          >
            <Text variant="subhead" weight="600" color="link">
              {first.forum.title} ›
            </Text>
          </Pressable>
        )}
        {!!first.prefix && <PrefixChip label={first.prefix} />}
      </View>
      <Text variant="title2" accessibilityRole="header">
        {first.title}
      </Text>
      <View style={sty.metaRow}>
        <Text variant="footnote" color="ink2" style={sty.flex}>
          {[first.author?.name, ago(first.startDate)].filter(Boolean).join(' · ')}
        </Text>
        {loggedIn && (
          <Button
            small
            variant="tonal"
            icon="watch"
            loading={watchBusy}
            title={
              first.watched ? (watchEmail ? sThread.watchingEmail : strings.thread.watching) : strings.thread.watch
            }
            accessibilityState={{ checked: first.watched }}
            accessibilityHint={sThread.watchOptions}
            onPress={() => setWatchOpen(true)}
          />
        )}
      </View>
      {!!first.poll && <PollCard threadId={first.id} poll={first.poll} />}
    </View>
  );

  const renderItem = ({ item }: { item: Row }) => {
    switch (item.kind) {
      case 'op-loading':
        return <Skeleton height={120} radius={t.radius.post} />;
      case 'gap':
        return (
          <View style={sty.gap}>
            <View style={sty.gapLabel}>
              <View style={sty.hairMuted} />
              <Text variant="footnote" weight="600" color="ink2">
                {strings.thread.earlier(item.count)}
              </Text>
              <View style={sty.hairMuted} />
            </View>
            <View style={sty.gapButtons}>
              <Button
                small
                variant="tonal"
                icon="up"
                title={strings.thread.showEarlier}
                loading={q.isFetchingPreviousPage}
                onPress={showEarlier}
              />
              <Button small variant="plain" title={strings.thread.toStart} onPress={toStart} />
            </View>
          </View>
        );
      case 'divider':
        return (
          <View style={sty.divider} accessibilityRole="header">
            <View style={sty.hair} />
            <Text variant="footnote" weight="700" color="actionText">
              {strings.thread.newSince}
            </Text>
            <View style={sty.hair} />
          </View>
        );
      default:
        return (
          <PostCard
            post={item.post}
            collapsed={item.collapsed}
            isOp={item.post.author.id === first?.author?.id}
            onQuotePress={quote}
            onMore={setActionsFor}
            onReactionsPress={(post) => setReactionsFor(post.id)}
            replyDisabled={cantReply}
            onReply={(post) => reply({ quote: post.id, quoteName: post.author.name })}
          />
        );
    }
  };

  const jumps = [
    ...(firstUnread > 0
      ? [{ icon: 'down' as const, label: strings.thread.jumpUnread, run: () => scrollTo(firstUnread) }]
      : []),
    { icon: 'down' as const, label: strings.thread.jumpLatest, run: () => void toLatest() },
    { icon: 'up' as const, label: strings.thread.jumpStart, run: toStart },
  ];

  // Cached thread: everything is just there. Loaded after the skeleton: posts and the pill fade in.
  return (
    <View style={sty.screen}>
      <LayoutAnimationConfig skipEntering>
        <ScreenHeader
          actions={
            <>
              {/* XenForo bookmarks are per post: the thread's bookmark is its first post's. */}
              {loggedIn && !!op && (
                <IconButton
                  icon="bookmark"
                  filled={op.bookmarked}
                  // Android's icons have no filled form: colour carries the state there.
                  color={op.bookmarked ? 'actionText' : 'ink'}
                  label={op.bookmarked ? strings.thread.removeThreadBookmark : strings.thread.bookmarkThread}
                  accessibilityState={{ checked: op.bookmarked }}
                  onPress={() => void toggleBookmark(op)}
                />
              )}
              {!!first && (
                <IconButton
                  icon="search"
                  label={ss.searchThread}
                  onPress={() =>
                    router.push({
                      pathname: '/search-in',
                      params: { thread: first.id, within: first.title },
                    } as unknown as Href)
                  }
                />
              )}
              <IconButton
                icon="share"
                label="Share"
                onPress={() => first && void Share.share({ url: first.url, message: `${first.title}\n${first.url}` })}
              />
              {loggedIn && !!first?.canEditTitle && (
                <IconButton icon="more" label={sThread.threadOptions} onPress={() => setMenuOpen(true)} />
              )}
            </>
          }
        />
        {multiPage && <ReadingBar value={progress(here, total?.n, atEnd)} />}
        {q.isPending || (needsLanding && !landed && !q.isError) ? (
          <PostsSkeleton />
        ) : q.isError && !q.data ? (
          <EmptyState
            icon="error"
            title={errorMessage(q.error)}
            action={s.common.retry}
            onAction={() => void q.refetch()}
          />
        ) : (
          <Animated.View entering={fadeIn} style={sty.flex}>
            <FlatList
              ref={list}
              data={rows}
              keyExtractor={rowKey}
              ListHeaderComponent={header}
              contentContainerStyle={{
                paddingHorizontal: t.space.l,
                // While replying, the last posts can scroll up above the half-height sheet.
                paddingBottom: composing ? winH * 0.6 : insets.bottom + 110,
                gap: t.space.m,
              }}
              // Anchor on the gap row (or the first post on screen after it), never the first post's preview:
              // "Show earlier" then opens the earlier posts right below the gap row, where it was tapped.
              maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
              initialNumToRender={6}
              windowSize={7}
              onViewableItemsChanged={onViewable}
              viewabilityConfig={viewability}
              // Without getItemLayout, scrollToIndex on an unmeasured row only reports failure and doesn't move.
              // Retrying the same call never measures it (the old silent loop), so scroll near it first.
              onScrollToIndexFailed={(e) => {
                if (retries.current++ > 4) return;
                list.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: false });
                setTimeout(() => list.current?.scrollToIndex({ index: e.index, viewPosition: 0, animated: true }), 100);
              }}
              onContentSizeChange={() => Date.now() < wantEnd.current && list.current?.scrollToEnd()}
              onScrollBeginDrag={() => {
                wantEnd.current = 0;
              }}
              onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
              onEndReachedThreshold={0.6}
              renderItem={renderItem}
              ListFooterComponent={q.isFetchingNextPage ? <Skeleton height={120} radius={t.radius.post} /> : undefined}
            />
          </Animated.View>
        )}
        {/* Under the reply sheet while composing: hidden, so a screen reader can't land on it there. */}
        <View
          style={[sty.replyBar, { bottom: insets.bottom + t.space.s }]}
          pointerEvents={composing ? 'none' : 'auto'}
          importantForAccessibility={composing ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={!!composing}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={draft ? strings.thread.continueDraftLabel : undefined}
            accessibilityState={{ disabled: cantReply }}
            disabled={cantReply}
            onPress={() => (loggedIn ? reply() : router.push('/login'))}
            style={sty.replyField}
          >
            <Icon name={cantReply ? 'lock' : draft ? 'edit' : 'reply'} size={18} color={draft ? 'link' : 'ink3'} />
            <Text variant="bodyUI" color={draft ? 'link' : 'ink3'} numberOfLines={1} style={sty.flex}>
              {!loggedIn
                ? strings.thread.logInToReply
                : !write.ok
                  ? write.reason
                  : cantReply
                    ? strings.thread.cantReply
                    : draft
                      ? strings.thread.continueDraft
                      : strings.thread.writeReply}
            </Text>
            {draft && <View style={sty.draftDot} />}
          </Pressable>
          {multiPage && !!total && (
            <Animated.View entering={popIn(reduce)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.thread.positionLabel(here, total.n, total.exact)}
                onPress={() => setJumpOpen(true)}
                style={({ pressed }) => [sty.jump, pressed && sty.jumpPressed]}
              >
                <Text variant="subhead" weight="700" color="ink" tabular>
                  {strings.thread.position(here, total.n, total.exact)}
                </Text>
                <Icon name="sort" size={16} color="ink2" />
              </Pressable>
            </Animated.View>
          )}
        </View>
      </LayoutAnimationConfig>
      <PostActions
        post={actionsFor}
        threadId={threadId}
        onClose={() => setActionsFor(null)}
        onQuotePart={loggedIn && !cantReply ? setQuoteFor : undefined}
      />
      <WhoReacted postId={reactionsFor} onClose={() => setReactionsFor(null)} />
      <QuoteSheet post={quoteFor} threadId={threadId} onClose={() => setQuoteFor(null)} onReply={reply} />
      <ActionSheet visible={jumpOpen} actions={jumps} cancel={s.common.cancel} onClose={() => setJumpOpen(false)} />
      <ActionSheet
        visible={watchOpen}
        actions={watchActions}
        cancel={s.common.cancel}
        onClose={() => setWatchOpen(false)}
      />
      <ActionSheet
        visible={menuOpen}
        actions={[
          {
            icon: 'edit',
            label: sThread.editThread,
            run: () => {
              if (guardWrite()) router.push({ pathname: '/thread-edit', params: { id: threadId } } as unknown as Href);
            },
          },
        ]}
        cancel={s.common.cancel}
        onClose={() => setMenuOpen(false)}
      />
      {composing && (
        <Animated.View exiting={fadeOut} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Composer
            key={composing.n}
            inline
            params={{
              mode: 'reply',
              id: String(threadId),
              ...(composing.quote && { quote: String(composing.quote), quoteName: composing.quoteName }),
            }}
            onDone={() => setComposing(null)}
          />
        </Animated.View>
      )}
    </View>
  );
}

const viewability = { itemVisiblePercentThreshold: 20 };

/** Thin reading-progress line under the header. Decorative: the pill says the same in words. */
function ReadingBar({ value }: { value: number }) {
  const sty = useStyles();
  const reduce = useReducedMotion();
  const v = useSharedValue(value);
  useEffect(() => {
    v.set(reduce ? value : withTiming(value, { duration: ms.enter, easing: ease.out }));
  }, [value, reduce, v]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: v.get() }] }));
  return (
    <View style={sty.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[sty.fill, fill]} />
    </View>
  );
}

function PostsSkeleton() {
  const t = useTheme();
  return (
    <View style={{ padding: t.space.l, gap: t.space.m }}>
      <Skeleton width="40%" height={14} />
      <Skeleton width="90%" height={26} />
      <Skeleton width="60%" height={14} />
      <Skeleton height={180} radius={t.radius.post} style={{ marginTop: t.space.l }} />
      <Skeleton height={140} radius={t.radius.post} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  head: { gap: t.space.s, paddingBottom: t.space.s },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, flexWrap: 'wrap' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  divider: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, paddingVertical: t.space.xs },
  hair: { flex: 1, height: 1, backgroundColor: t.colors.actionText, opacity: 0.6 },
  hairMuted: { flex: 1, height: 1, backgroundColor: t.colors.lineStrong },
  gap: { gap: t.space.s, paddingVertical: t.space.xs },
  gapLabel: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  gapButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: t.space.s,
    flexWrap: 'wrap',
  },
  track: {
    height: 2,
    marginHorizontal: t.space.l,
    borderRadius: 1,
    backgroundColor: t.colors.fill,
    overflow: 'hidden',
  },
  fill: { height: 2, width: '100%', backgroundColor: t.colors.link, transformOrigin: 'left' },
  replyBar: {
    position: 'absolute',
    left: t.space.l,
    right: t.space.l,
    flexDirection: 'row',
    gap: t.space.s,
    padding: t.space.xs,
    borderRadius: 999,
    backgroundColor: t.colors.surfaceRaised,
    ...t.elevation.floating,
  },
  replyField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    backgroundColor: t.colors.fill,
    borderRadius: 999,
    paddingHorizontal: t.space.l,
    minHeight: t.size.buttonHeight,
  },
  jump: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    backgroundColor: t.colors.fill,
    borderRadius: 999,
    paddingHorizontal: t.space.l,
    minHeight: t.size.buttonHeight,
  },
  jumpPressed: { opacity: 0.85 },
  draftDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.colors.link },
}));
