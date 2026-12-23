import { FlashList } from '@shopify/flash-list';
import { AdCard } from '@/features/ads/AdCard';
import { isAdSlot, withAds } from '@/features/ads/placement';
import { useContentFilters } from '@/features/safety/filters';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import type { ForumFilters, ForumNode, ThreadSummary } from 'scubatalk-sdk';
import { ForumFilterBar } from './ForumFilterBar';
import { ThreadRow } from './ThreadRow';
import { type ForumWatch, WatchSheet } from './WatchSheet';
import { sw } from './strings';
import { idParam } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { db } from '@/sdk/client';
import { useForum, useWatchedForums } from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { ss } from '@/features/search/strings';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  Banner,
  BottomSheet,
  Button,
  EmptyState,
  FloatingButton,
  Icon,
  IconButton,
  ScreenHeader,
  Skeleton,
  Text,
  useTabBarSpace,
} from '@/ui';

export function ForumScreen() {
  const tabSpace = useTabBarSpace();
  const t = useTheme();
  const st = useStyles();
  const params = useLocalSearchParams<{ id: string; title?: string }>();
  const id = idParam(params.id);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<ForumFilters>({});
  const q = useForum(id, page, filters);
  const pull = usePullRefresh(q.refetch);
  const data = q.data;
  const content = useContentFilters();
  const threads = (data?.items ?? []).filter((x) => !x.sticky && !content.hides(x.author?.id, x.title));
  const rows = withAds(threads, data?.ads, `${id}-${page}`, id + page);
  const pinned = (data?.items ?? []).filter((x) => x.sticky);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  // Open a pinned thread once its sheet has closed: a push from inside the closing modal is torn down.
  const openPinned = useRef<ThreadSummary | null>(null);
  const { height } = useWindowDimensions();
  const actions = useForumActions(id, data?.title ?? params.title ?? '');
  const [watchOpen, setWatchOpen] = useState(false);

  return (
    <View style={st.screen}>
      <ScreenHeader
        actions={
          <>
            <IconButton
              icon="search"
              label={ss.searchForum}
              onPress={() =>
                router.push({
                  pathname: '/search-in',
                  params: { forum: id, within: data?.title ?? params.title ?? '' },
                } as unknown as Href)
              }
            />
            {actions.loggedIn && (
              <>
                <IconButton
                  icon="watch"
                  filled={actions.watching}
                  label={sw.title}
                  accessibilityState={{ checked: actions.watching, disabled: !actions.watchKnown || actions.busy }}
                  disabled={!actions.watchKnown || actions.busy}
                  onPress={() => guardWrite() && setWatchOpen(true)}
                />
                <IconButton
                  icon="markRead"
                  label={s.forum.markRead}
                  disabled={actions.busy}
                  onPress={() => void actions.markRead()}
                />
              </>
            )}
          </>
        }
      />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={rows}
        keyExtractor={(x) => (isAdSlot(x) ? x.adKey : String(x.id))}
        getItemType={(x) => (isAdSlot(x) ? 'ad' : 'thread')}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 160 }}
        refreshControl={
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        }
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {data?.title ?? params.title ?? ''}
            </Text>
            {!!data?.description && (
              <Text variant="subhead" color="ink2">
                {data.description}
              </Text>
            )}
            <ForumFilterBar
              value={filters}
              onChange={(f) => {
                setFilters(f);
                setPage(1);
              }}
            />
            {pinned.length > 0 && page === 1 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setPinnedOpen(true)}
                style={({ pressed }) => [st.pinned, pressed && { opacity: 0.75 }]}
              >
                <Icon name="pin" size={16} color="onWarningContainer" />
                <Text variant="subhead" weight="600" color="onWarningContainer" style={st.flex}>
                  {s.forum.pinned(pinned.length)}
                </Text>
                <Icon name="chevron" size={14} color="onWarningContainer" />
              </Pressable>
            )}
            {q.isPending && <RowsSkeleton />}
            {q.isError && !data && (
              <EmptyState
                icon="error"
                title={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            )}
            {q.isSuccess && !threads.length && <EmptyState icon="forum" title={s.forum.empty} />}
          </View>
        }
        renderItem={({ item, index }) => {
          if (isAdSlot(item))
            return (
              <View style={st.ad}>
                <AdCard key={item.adKey} ads={item.ads} path={`/forums/${id}/`} />
              </View>
            );
          // An ad card splits the rows into groups, each with its own rounded ends.
          const [above, below] = [rows[index - 1], rows[index + 1]];
          return <ThreadRow thread={item} first={!above || isAdSlot(above)} last={!below || isAdSlot(below)} />;
        }}
        ListFooterComponent={
          data && data.totalPages > 1 ? (
            <View style={st.pager}>
              <Button
                small
                variant="tonal"
                title="Previous"
                disabled={page <= 1}
                onPress={() => setPage((p) => p - 1)}
              />
              <Text variant="subhead" color="ink2" tabular>
                {page} / {data.totalPages}
              </Text>
              <Button
                small
                variant="tonal"
                title="Next"
                disabled={page >= data.totalPages}
                onPress={() => setPage((p) => p + 1)}
              />
            </View>
          ) : null
        }
      />
      {data?.canPostThread && (
        <View style={[st.fab, { bottom: tabSpace - 30 }]}>
          <FloatingButton
            title={s.forum.newThread}
            onPress={() => guardWrite() && router.push({ pathname: '/compose', params: { mode: 'thread', id } })}
          />
        </View>
      )}
      {!!actions.notice && (
        <View style={[st.notice, { bottom: tabSpace + 36 }]}>
          <Banner icon={actions.notice.ok ? 'check' : 'error'} text={actions.notice.text} />
        </View>
      )}
      <BottomSheet
        visible={pinnedOpen}
        onClose={() => setPinnedOpen(false)}
        onClosed={() => {
          const x = openPinned.current;
          openPinned.current = null;
          if (x) router.push({ pathname: '/thread/[id]', params: { id: x.id, unread: x.unread ? 1 : 0 } });
        }}
      >
        <Text variant="headline" accessibilityRole="header" style={st.sheetTitle}>
          {s.forum.pinnedTitle}
        </Text>
        <ScrollView style={{ maxHeight: height * 0.6 }}>
          {pinned.map((x, i) => (
            <ThreadRow
              key={x.id}
              thread={x}
              first={i === 0}
              last={i === pinned.length - 1}
              onOpen={() => {
                openPinned.current = x;
                setPinnedOpen(false);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>
      <WatchSheet
        visible={watchOpen}
        current={actions.watch}
        onClose={() => setWatchOpen(false)}
        onSave={(w) => {
          setWatchOpen(false);
          void actions.saveWatch(w);
        }}
        onStop={() => {
          setWatchOpen(false);
          void actions.unwatch();
        }}
      />
    </View>
  );
}

/** Watch / unwatch the forum and mark it read, with a short notice (no undo: the site has none). */
function useForumActions(id: number, title: string) {
  const { loggedIn } = useSession();
  const watched = useWatchedForums(loggedIn);
  const current = watched.data?.find((f) => f.id === id);
  const watching = !!current;
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string }>();
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const run = async (work: () => Promise<void>, failed: string, done?: string) => {
    setBusy(true);
    try {
      await work();
      if (done) setNotice({ ok: true, text: done });
    } catch (e) {
      setNotice({ ok: false, text: `${failed} ${errorMessage(e)}` });
    } finally {
      setBusy(false);
    }
  };
  return {
    loggedIn,
    // Until the list loads, watching is unknown: a blind watch call would reset the notification settings.
    watchKnown: watched.isSuccess,
    watching,
    /** How you watch it (from the watched list); undefined when not watching. */
    watch: current?.watch ?? (watching ? { notify: 'thread' as const, alerts: true, email: false } : undefined),
    busy,
    notice,
    saveWatch: (w: ForumWatch) =>
      guardWrite() &&
      run(async () => {
        await db.forums.watch(id, { notify: w.notify, alerts: w.alerts, email: w.email });
        // Update the list in place rather than reloading it.
        queryClient.setQueryData<ForumNode[]>(['watched-forums'], (list = []) =>
          watching
            ? list.map((f) => (f.id === id ? { ...f, watch: w } : f))
            : [...list, { id, type: 'forum', title, url: '', unread: false, subforums: [], watch: w }],
        );
      }, s.forum.watchFailed),
    unwatch: () =>
      guardWrite() &&
      run(async () => {
        await db.forums.unwatch(id);
        queryClient.setQueryData<ForumNode[]>(['watched-forums'], (list = []) => list.filter((f) => f.id !== id));
      }, s.forum.watchFailed),
    markRead: () =>
      run(
        async () => {
          await db.forums.markRead(id);
          void queryClient.invalidateQueries({ queryKey: ['forum', id] });
          void queryClient.invalidateQueries({ queryKey: ['forums'] });
        },
        s.forum.markReadFailed,
        s.forum.markedRead,
      ),
  };
}

function RowsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width={38} height={38} radius={19} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width="90%" height={16} />
            <Skeleton width="40%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  ad: { paddingVertical: t.space.m },
  screen: { flex: 1, backgroundColor: t.colors.bg },
  head: { gap: t.space.s, paddingBottom: t.space.l },
  pinned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    backgroundColor: t.colors.warningContainer,
    borderRadius: t.radius.input,
    padding: t.space.m,
    marginTop: t.space.s,
    minHeight: t.size.touchMin,
  },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.space.l },
  fab: { position: 'absolute', right: t.space.l, bottom: 110 },
  // Above the New thread button.
  notice: { position: 'absolute', left: t.space.l, right: t.space.l, bottom: 176 },
  flex: { flex: 1 },
  sheetTitle: { paddingHorizontal: t.space.s, paddingBottom: t.space.s },
  skel: { gap: t.space.l, marginTop: t.space.l },
  skelRow: { flexDirection: 'row', gap: t.space.m, alignItems: 'center' },
}));
