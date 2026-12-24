import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView, useKeyboardHandler, useKeyboardState } from 'react-native-keyboard-controller';
import { useSharedValue } from 'react-native-reanimated';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { type ConversationMessage, isScubaTalkError, markdownToHtml, parseContent, toPlainText } from 'scubatalk-sdk';
import { SessionChecking } from '@/features/account/SessionChecking';
import { dayLabel, groupByDay } from '@/features/alerts/format';
import { sAlerts } from '@/features/alerts/strings';
import { PostContent, PostErrorBoundary } from '@/features/content/PostContent';
import { useContentFilters } from '@/features/safety/filters';
import { ago, idParam } from '@/lib/format';
import { useSendWait } from '@/lib/useSendWait';
import { type PhotoSet, photosHtml, usePhotos } from '@/features/composer/photos';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { reactionById, ReactionIcon } from '@/features/thread/ReactionIcon';
import { ReactionPicker } from '@/features/thread/ReactionPicker';
import { reactionSummary } from '@/features/thread/reactions';
import { s as app, st as posts } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Button, EmptyState, IconButton, ScreenHeader, Skeleton, Text } from '@/ui';
import { ConversationMenu } from './ConversationMenu';
import { InlineComposer, useDmDraft } from './InlineComposer';
import { type Pending, unsettled } from './pending';
import {
  dmReplyFormKey,
  dropOlderPages,
  FEW,
  loadDmReplyForm,
  reactToMessage,
  refreshConversation,
  sendMessage,
  skipToNewest,
  useConversation,
  useFindMessage,
  useLiveConversation,
} from './queries';
import { sMessages as s } from './strings';

type Item = { kind: 'day'; label: string } | { kind: 'msg'; m: ConversationMessage } | { kind: 'pending'; p: Pending };

/**
 * One conversation: chat bubbles between two people, post cards for groups, and a chat bar to reply.
 * A sent message shows at once at the end (sending, then sent, or failed with retry) and gives way to
 * the real one when the refreshed pages bring it in.
 */
export function ConversationScreen() {
  const params = useLocalSearchParams<{ id: string; message?: string }>();
  const id = idParam(params.id);
  return id ? <OpenConversation key={id} id={id} /> : <FindConversation message={idParam(params.message)} />;
}

/** Opened from a link to one message: finds its conversation, then this same screen shows it. */
function FindConversation({ message }: { message: number }) {
  const st = useStyles();
  const { loggedIn, checking } = useSession();
  const q = useFindMessage(message, loggedIn);
  useEffect(() => {
    if (q.data) router.setParams({ id: String(q.data) });
  }, [q.data]);
  return (
    <View style={st.screen}>
      <ScreenHeader />
      {!loggedIn && checking ? (
        <SessionChecking />
      ) : !loggedIn ? (
        <EmptyState
          icon="messages"
          title={s.guestTitle}
          text={s.guestText}
          action={s.login}
          onAction={() => router.push('/login')}
        />
      ) : q.isError ? (
        <EmptyState
          icon="error"
          title={s.loadConversationError}
          text={errorMessage(q.error)}
          action={app.common.retry}
          onAction={() => void q.refetch()}
        />
      ) : (
        <View style={st.finding}>
          <BubblesSkeleton />
        </View>
      )}
    </View>
  );
}

function OpenConversation({ id }: { id: number }) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ n?: string; title?: string; message?: string }>();
  const { loggedIn, checking, user } = useSession();
  // Opened from a link to one message: start there. Otherwise at the newest message.
  const linked = idParam(params.message);
  useState(() => !linked && dropOlderPages(id));
  const q = useConversation(id, loggedIn);
  const pull = usePullRefresh(() =>
    refreshConversation(id).then(
      () => ({ isError: false }),
      () => ({ isError: true }),
    ),
  );
  const [menuOpen, setMenuOpen] = useState(false);
  // The newest page has the current title and what you may do.
  const first = q.data?.pages.at(-1);
  useLiveConversation(id, loggedIn && !!q.data, first?.title);
  const messages = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  // The newest page can hold a single message: then the one before it loads too, before anything shows.
  const { hasNextPage, isFetchingNextPage, fetchNextPage, hasPreviousPage, isFetchingPreviousPage, fetchPreviousPage } =
    q;
  const short = !linked && q.data?.pages.length === 1 && messages.length < FEW && hasPreviousPage;
  const [opened, setOpened] = useState(false);
  // The list mounts with its messages: mounted empty, it would open at the top and not at the end.
  if (!opened && q.data && (!short || q.isFetchPreviousPageError)) setOpened(true);
  useEffect(() => {
    if (!opened && short && !isFetchingPreviousPage) void fetchPreviousPage();
  }, [opened, short, isFetchingPreviousPage, fetchPreviousPage]);

  // The list row passes the participant count; links from alerts don't, so fall back to who has posted.
  // ponytail: the fallback calls a group where only two have posted yet a one-to-one chat.
  const authors = useMemo(() => {
    const seen = new Map<number, ConversationMessage['author']>();
    for (const m of messages) seen.set(m.author.id, m.author);
    return [...seen.values()];
  }, [messages]);
  const group = Math.max(Number(params.n) || 0, authors.length) > 2;
  const others = authors.filter((a) => a.id !== user?.id);

  const [pending, setPending] = useState<Pending[]>([]);
  const [wait, setWait] = useSendWait('messages.reply');
  const [text, setText] = useDmDraft(id);
  const [sendError, setSendError] = useState<string>();
  const shown = useMemo(() => unsettled(pending, messages, user?.id), [pending, messages, user?.id]);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (const g of groupByDay(messages, (m) => m.date)) {
      if (g.ts) out.push({ kind: 'day', label: dayLabel(g.ts, sAlerts) });
      for (const m of g.items) out.push({ kind: 'msg', m });
    }
    for (const p of shown) out.push({ kind: 'pending', p });
    return out;
  }, [messages, shown]);

  const list = useRef<FlashListRef<Item>>(null);
  // Stay at the newest message, whatever loads or changes height, until the reader scrolls away from it.
  // Only their own scrolling counts: the list also moves by itself while it measures messages.
  const atEnd = useRef(!linked);
  const toEnd = (animated = true) => {
    atEnd.current = true;
    void list.current?.scrollToEnd({ animated });
  };
  const jumped = useRef(false);
  const goToLinked = () => {
    if (!linked || jumped.current) return;
    jumped.current = true;
    const index = items.findIndex((i) => i.kind === 'msg' && i.m.id === linked);
    if (index >= 0) void list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: false });
  };
  // A later page can turn up while the end is already in view, and then no scroll asks for it.
  const nearEnd = useRef(!linked);
  const [farBack, setFarBack] = useState(false);
  const fromEnd = ({ contentOffset, contentSize, layoutMeasurement }: NativeScrollEvent) =>
    contentSize.height - contentOffset.y - layoutMeasurement.height;
  const settled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    atEnd.current = fromEnd(e.nativeEvent) < 200;
  };
  const lastItem = useRef<string>(undefined);
  const onContentSizeChange = () => {
    const last = items.at(-1);
    const key = last && (last.kind === 'msg' ? `m${last.m.id}` : last.kind);
    // A new message at the end: the list scrolls to it by itself, animated.
    const added = !!lastItem.current && key !== lastItem.current;
    lastItem.current = key;
    if (atEnd.current && key && !added) void list.current?.scrollToEnd({ animated: false });
  };
  const mayLoad = useRef(false);
  const loadEarlier = () => {
    mayLoad.current = false;
    if (hasPreviousPage && !isFetchingPreviousPage) void fetchPreviousPage();
  };
  const [skipping, setSkipping] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const goToNewest = async () => {
    if (!hasNextPage) return toEnd();
    // Opened at an older message: the pages between aren't loaded, so start over from the newest.
    setSkipping(true);
    try {
      await skipToNewest(id);
      // As if it had just been opened at the newest message (the list is a new one, by its key).
      atEnd.current = true;
      nearEnd.current = true;
      mayLoad.current = false;
      lastItem.current = undefined;
      setFarBack(false);
      setSkipped(true);
    } catch (e) {
      setSendError(errorMessage(e));
    } finally {
      setSkipping(false);
    }
  };
  useEffect(() => {
    if (!hasNextPage || !nearEnd.current || isFetchingNextPage) return;
    // One page: the next one waits until the reader has scrolled to the end of this one.
    nearEnd.current = false;
    void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  // Opening the keyboard to type jumps to the latest messages, as chat apps do.
  // Only when it opens: a drag-to-dismiss you let go of brings it back up without moving the list.
  const keyboardUp = useSharedValue(false);
  // Visible from the moment it starts opening until it has fully closed, so dragging it away isn't a pull.
  const keyboardOpen = useKeyboardState((k) => k.isVisible);
  useKeyboardHandler({
    onEnd: (e) => {
      'worklet';
      if (e.height > 0 && !keyboardUp.get()) scheduleOnRN(toEnd);
      keyboardUp.set(e.height > 0);
    },
  });

  const photoKit = usePhotos(() => loadDmReplyForm(id), setSendError);
  const patch = (key: string, change: Partial<Pending>) =>
    setPending((xs) => xs.map((x) => (x.key === key ? { ...x, ...change } : x)));
  /** `body`: the typed text (goes back into the field on failure); `photos`: what the message carries. */
  async function deliver(p: Pending, body: string, photos: PhotoSet) {
    try {
      await sendMessage(id, p.html, photos.photos.length ? photos.form?.attachmentHash : undefined);
      patch(p.key, { status: 'sent' });
    } catch (e) {
      if (isScubaTalkError(e) && e.outcome === 'unknown') {
        // No retry offered: it may have landed, and the refresh settles it if so.
        patch(p.key, { status: 'unknown' });
        return;
      }
      // Definitely not sent: the text goes back into the field (and its draft) so nothing is lost.
      setPending((xs) => xs.filter((x) => x.key !== p.key));
      if (body) setText((cur) => (cur.trim() ? `${body}\n${cur}` : body));
      if (photos.photos.length) photoKit.restore(photos);
      if (isScubaTalkError(e, 'RATE_LIMITED') && e.retryAfter) {
        setWait(Math.ceil(e.retryAfter));
        setSendError(s.flood(Math.ceil(e.retryAfter)));
      } else setSendError(`${s.notSent} ${errorMessage(e)}`);
    }
  }
  const send = () => {
    const body = text.trim();
    if ((!body && !photoKit.photos.length) || photoKit.uploading || wait > 0 || !guardWrite()) return;
    setText('');
    setSendError(undefined);
    const photos = photoKit.take();
    // The form's hash goes with this message: a photo added meanwhile loads a fresh form.
    if (photos.photos.length) queryClient.removeQueries({ queryKey: dmReplyFormKey(id) });
    const p: Pending = {
      key: `p${Date.now()}`,
      text: body || s.photoOnly(photos.photos.length),
      html: (body ? markdownToHtml(body) : '') + photosHtml(photos.photos),
      at: Date.now(),
      after: messages.reduce((n, m) => Math.max(n, m.id), 0),
      status: 'sending',
    };
    setPending((xs) => [...xs, p]);
    void deliver(p, body, photos);
    requestAnimationFrame(() => toEnd());
  };

  const title = first?.title ?? params.title ?? '';

  return (
    <View style={st.screen}>
      <View style={[st.header, { paddingTop: insets.top + t.space.xs }]}>
        <IconButton
          icon="back"
          label={app.common.back}
          tone="none"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        {others[0] && <Avatar name={others[0].name} url={others[0].avatarUrl} size={t.size.avatarMd} />}
        <View style={st.flex} accessible accessibilityRole="header">
          <Text variant="headline" numberOfLines={1}>
            {title}
          </Text>
          {others.length > 0 && (
            <Text variant="footnote" color="ink2" numberOfLines={1}>
              {s.withYou(others.map((a) => a.name))}
            </Text>
          )}
        </View>
        {loggedIn && !!first && <IconButton icon="more" label={s.more} tone="none" onPress={() => setMenuOpen(true)} />}
      </View>
      {loggedIn && !!first && (
        <ConversationMenu
          id={id}
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          canInvite={first.canInvite}
          canEdit={first.canEdit}
        />
      )}

      {/* Keyboard-controller's (frame-synced) avoider: the list shrinks and the chat bar rides the keyboard. */}
      <KeyboardAvoidingView behavior="padding" style={st.flex}>
        {!loggedIn && checking ? (
          <SessionChecking />
        ) : !loggedIn ? (
          <EmptyState
            icon="messages"
            title={s.guestTitle}
            text={s.guestText}
            action={s.login}
            onAction={() => router.push('/login')}
          />
        ) : q.isError && !q.data ? (
          <EmptyState
            icon="error"
            title={s.loadConversationError}
            text={errorMessage(q.error)}
            action={app.common.retry}
            onAction={() => void q.refetch()}
          />
        ) : !opened ? (
          <View style={st.finding}>
            <BubblesSkeleton />
          </View>
        ) : (
          <View style={st.flex}>
            <FlashList
              ref={list}
              key={skipped ? 'newest' : 'opened'}
              data={items}
              extraData={wait}
              maintainVisibleContentPosition={{
                startRenderingFromBottom: !linked || skipped,
                // Later pages still to come aren't new messages: don't run down to them.
                autoscrollToBottomThreshold: hasNextPage ? undefined : 0.2,
              }}
              onLoad={goToLinked}
              onContentSizeChange={onContentSizeChange}
              scrollEventThrottle={64}
              onScroll={(e) => {
                const left = fromEnd(e.nativeEvent);
                nearEnd.current = left < 200;
                const screen = e.nativeEvent.layoutMeasurement.height;
                setFarBack(left > 2 * screen);
                // One page for each time the reader scrolls up: never while the list settles, never the whole history.
                if (mayLoad.current && e.nativeEvent.contentOffset.y < screen) loadEarlier();
              }}
              onScrollBeginDrag={() => {
                atEnd.current = false;
                mayLoad.current = true;
              }}
              // Let go while moving: it's settled when the glide ends.
              onScrollEndDrag={(e) => {
                if (!e.nativeEvent.velocity?.y) settled(e);
              }}
              onMomentumScrollEnd={settled}
              onScrollToTop={settled}
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              getItemType={(i) => (i.kind === 'msg' ? (group ? 'card' : 'bubble') : i.kind)}
              keyExtractor={(i) => (i.kind === 'msg' ? `m${i.m.id}` : i.kind === 'pending' ? i.p.key : `d${i.label}`)}
              contentContainerStyle={{ padding: t.space.l, paddingBottom: t.space.xxl }}
              refreshControl={
                // Always there: on Android, adding or removing it rebuilds the list and loses the place (feedback #115).
                <RefreshControl
                  enabled={!keyboardOpen}
                  refreshing={pull.refreshing}
                  onRefresh={pull.onRefresh}
                  tintColor={t.colors.ink3}
                />
              }
              onEndReached={() => {
                if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
              }}
              ListHeaderComponent={
                isFetchingPreviousPage ? (
                  <ActivityIndicator style={st.gap} color={t.colors.ink3} />
                ) : hasPreviousPage ? (
                  // For short pages, and for screen readers, whose scrolling isn't a drag.
                  <Button
                    small
                    variant="plain"
                    title={s.earlier}
                    onPress={() => {
                      atEnd.current = false;
                      loadEarlier();
                    }}
                  />
                ) : null
              }
              renderItem={({ item }) =>
                item.kind === 'day' ? (
                  <View style={st.dayWrap}>
                    <Text variant="footnote" weight="700" color="ink2" accessibilityRole="header" style={st.day}>
                      {item.label}
                    </Text>
                  </View>
                ) : item.kind === 'pending' ? (
                  <PendingBubble
                    wait={wait}
                    p={item.p}
                    onRemove={() => setPending((xs) => xs.filter((x) => x.key !== item.p.key))}
                  />
                ) : (
                  <Message m={item.m} mine={item.m.author.id === user?.id} group={group} />
                )
              }
            />
            {(farBack || skipping) && (
              <IconButton
                icon="down"
                label={s.newest}
                disabled={skipping}
                style={st.newest}
                onPress={() => void goToNewest()}
              />
            )}
          </View>
        )}

        {loggedIn &&
          q.data &&
          (first?.canReply ? (
            <InlineComposer
              text={text}
              onChangeText={setText}
              wait={wait}
              error={sendError}
              onSend={send}
              photos={photoKit.photos}
              uploading={photoKit.uploading}
              onAddPhoto={() => {
                if (guardWrite()) void photoKit.add();
              }}
              onRemovePhoto={(a) => void photoKit.remove(a)}
            />
          ) : (
            <View style={[st.composer, { paddingBottom: insets.bottom + t.space.s }]}>
              <Text variant="subhead" color="ink2" align="center" style={st.flex}>
                {s.locked2}
              </Text>
            </View>
          ))}
      </KeyboardAvoidingView>
    </View>
  );
}

/** Your message before the site has it: dimmed while sending; "might have sent" can be dismissed. */
function PendingBubble({ p, wait, onRemove }: { p: Pending; wait: number; onRemove: () => void }) {
  const st = useStyles();
  const status =
    p.status === 'sending' ? (wait > 0 ? s.sendsIn(wait) : s.sending) : p.status === 'sent' ? s.sent : s.maybeSent;
  return (
    <View style={[st.bubbleRow, st.mineRow, st.gap]}>
      <View style={[st.bubbleCol, st.mineCol]}>
        <View
          style={[st.bubble, st.harbour, p.status === 'sending' && st.sending]}
          accessible
          accessibilityLabel={`${s.you}: ${p.text}. ${status}`}
        >
          <Text variant="body" color="onHarbour" selectable>
            {p.text}
          </Text>
        </View>
        <Text
          variant="footnote"
          color={p.status === 'unknown' ? 'ink2' : 'ink3'}
          align="right"
          accessibilityLiveRegion="polite"
        >
          {status}
        </Text>
        {p.status === 'unknown' && <Button small variant="plain" title={s.remove} onPress={onRemove} />}
      </View>
    </View>
  );
}

const Message = memo(function Message({ m, mine, group }: { m: ConversationMessage; mine: boolean; group: boolean }) {
  const t = useTheme();
  const st = useStyles();
  const filters = useContentFilters();
  const blocks = useMemo(() => parseContent(m.html), [m.html]);
  const plain = useMemo(() => toPlainText(blocks), [blocks]);
  const [reveal, setReveal] = useState(false);

  const [picker, setPicker] = useState(false);
  const [reactError, setReactError] = useState<string>();

  const reason = mine
    ? null
    : filters.isBlocked(m.author.id)
      ? s.blocked
      : filters.matchesKeyword(plain)
        ? s.filtered
        : null;
  if (reason && !reveal)
    return (
      <View style={[st.collapsed, st.gap]}>
        <Text variant="footnote" color="ink2" style={st.flex}>
          {reason}
        </Text>
        <Button small variant="plain" title={s.show} onPress={() => setReveal(true)} />
      </View>
    );

  const name = mine ? s.you : m.author.name;
  const content = (
    <PostErrorBoundary
      fallback={
        <Text variant="subhead" color="ink2">
          {s.broken}
        </Text>
      }
    >
      <PostContent blocks={blocks} />
    </PostErrorBoundary>
  );

  const summary = reactionSummary(m);
  const myReaction = reactionById(m.myReactionId ?? 0);
  const reactions = summary.total > 0 && (
    <View style={st.reactions} accessible accessibilityLabel={s.reacted(m.reactionsText, summary.total)}>
      {summary.ids.slice(0, 3).map((id) => (
        <ReactionIcon key={id} id={id} size={18} />
      ))}
      <Text variant="footnote" weight="600" color="ink2" tabular>
        {summary.total}
      </Text>
    </View>
  );
  const react = m.canReact && (
    <IconButton
      icon="react"
      filled={!!myReaction}
      label={myReaction ? `${posts.thread.react}: ${myReaction.title}` : posts.thread.react}
      tone="none"
      size={32}
      iconSize={18}
      color={myReaction ? 'actionText' : 'ink3'}
      onPress={() => {
        if (guardWrite()) setPicker(true);
      }}
    />
  );
  const reactExtras = (
    <>
      {!!reactError && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {reactError}
        </Text>
      )}
      {picker && (
        <ReactionPicker
          visible
          mine={m.myReactionId}
          onPick={(id) => {
            setPicker(false);
            setReactError(undefined);
            reactToMessage(m, id).catch((e) => setReactError(errorMessage(e)));
          }}
          onClose={() => setPicker(false)}
        />
      )}
    </>
  );

  if (group)
    return (
      <View style={[st.card, st.gap]}>
        <View style={st.cardHead} accessible accessibilityLabel={`${name}, ${ago(m.date)}`}>
          <Avatar name={m.author.name} url={m.author.avatarUrl} size={t.size.avatarMd} badges={m.author.badges} />
          <Text variant="headline" color="link" numberOfLines={1} style={st.flex}>
            {name}
          </Text>
          <Text variant="footnote" color="ink3" tabular>
            {ago(m.date)}
          </Text>
        </View>
        {content}
        {(!!reactions || !!react) && (
          <View style={[st.foot, st.cardFoot]}>
            {reactions}
            {react}
          </View>
        )}
        {reactExtras}
      </View>
    );

  // Own plain-text messages are harbour bubbles. Anything richer (links, mentions, quotes, images)
  // keeps the surface bubble, since PostContent draws in ink on surface.
  const harbour =
    mine &&
    blocks.length > 0 &&
    blocks.every(
      (b) =>
        b.type === 'paragraph' &&
        b.children.every((i) => i.type === 'break' || (i.type === 'text' && !i.marks?.length)),
    );
  return (
    <View style={[st.bubbleRow, mine && st.mineRow, st.gap]}>
      {!mine && (
        <Avatar name={m.author.name} url={m.author.avatarUrl} size={t.size.avatarSm} badges={m.author.badges} />
      )}
      <View style={[st.bubbleCol, mine && st.mineCol]}>
        <View
          style={[st.bubble, harbour && st.harbour]}
          accessible={harbour}
          accessibilityLabel={harbour ? `${name}: ${plain}` : undefined}
        >
          {harbour ? (
            <Text variant="body" color="onHarbour" selectable>
              {plain}
            </Text>
          ) : (
            content
          )}
        </View>
        <View style={[st.foot, mine && st.mineRow]}>
          <Text variant="footnote" color="ink3" tabular accessibilityLabel={`${name}, ${ago(m.date)}`}>
            {ago(m.date)}
          </Text>
          {reactions}
          {react}
        </View>
        {reactExtras}
      </View>
    </View>
  );
});

function BubblesSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      <Skeleton width="70%" height={64} radius={22} />
      <Skeleton width="60%" height={48} radius={22} style={st.skelMine} />
      <Skeleton width="75%" height={80} radius={22} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  gap: { marginBottom: t.space.m },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    paddingHorizontal: t.space.s,
    paddingBottom: t.space.s,
    backgroundColor: t.colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: t.colors.line,
  },
  newest: { position: 'absolute', right: t.space.l, bottom: t.space.l, ...t.elevation.floating },
  finding: { flex: 1, padding: t.space.l },
  foot: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  cardFoot: { justifyContent: 'flex-end' },
  reactions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    paddingHorizontal: t.space.s,
    paddingVertical: t.space.xxs,
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.fill,
  },
  dayWrap: { alignItems: 'center', marginVertical: t.space.s },
  day: {
    backgroundColor: t.colors.fill,
    borderRadius: t.radius.chip,
    paddingHorizontal: t.space.m,
    paddingVertical: t.space.xxs,
    overflow: 'hidden',
  },
  collapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.input,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.xs,
  },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.post,
    padding: t.space.l,
    gap: t.space.m,
    ...t.elevation.card,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.space.s },
  mineRow: { justifyContent: 'flex-end' },
  bubbleCol: { maxWidth: '82%', gap: t.space.xxs, alignItems: 'flex-start' },
  mineCol: { alignItems: 'flex-end' },
  bubble: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.m,
    ...t.elevation.card,
  },
  harbour: { backgroundColor: t.colors.harbour },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    paddingHorizontal: t.space.m,
    paddingTop: t.space.s,
    backgroundColor: t.colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: t.colors.line,
  },
  sending: { opacity: 0.6 },
  skel: { gap: t.space.m },
  skelMine: { alignSelf: 'flex-end' },
}));
