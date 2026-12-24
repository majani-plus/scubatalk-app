import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { AccountStatusBanner } from '@/features/account/AccountStatusBanner';
import { SessionChecking } from '@/features/account/SessionChecking';
import { AdCard } from '@/features/ads/AdCard';
import { useEvent } from '@/features/ads/event';
import { type AdSlot, isAdSlot, withAds } from '@/features/ads/placement';
import { useContentFilters } from '@/features/safety/filters';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, RefreshControl, View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Ad, MediaSummary, ThreadSummary } from 'scubatalk-sdk';
import { ago } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { useUnreadConversations } from '@/features/messages/alerts';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  Avatar,
  Button,
  EmptyState,
  IconButton,
  PostCount,
  SegmentedTabs,
  Skeleton,
  TabTitle,
  Text,
  useTabScrollToTop,
} from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { type ThreadFeed, useMarkAllRead, useMediaFeed, useThreadFeed } from './queries';
import { sf } from './strings';

type Tab = ThreadFeed | 'media';
type Item = ThreadSummary | MediaSummary;
type FeedRow = Item | AdSlot;

const TABS = [
  { value: 'new', label: sf.tabs.new },
  { value: 'unread', label: sf.tabs.unread },
  { value: 'watched', label: sf.tabs.watched },
  { value: 'media', label: sf.tabs.media },
] as const;

const isMedia = (x: Item): x is MediaSummary => 'type' in x;

export function NewFeedScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn, checking } = useSession();
  const dmUnread = useUnreadConversations().count;
  const [tab, setTab] = useState<Tab>('new');
  const list = useTabScrollToTop<FlashListRef<FeedRow>>();
  const guest = !loggedIn && (tab === 'unread' || tab === 'watched');

  // Both hooks always run (rules of hooks); only the active tab's query is enabled.
  const threads = useThreadFeed(tab === 'media' ? 'new' : tab, tab !== 'media' && !guest);
  const media = useMediaFeed(tab === 'media');
  const q = tab === 'media' ? media : threads;
  const pull = usePullRefresh(q.refetch, ['feed', tab]);
  const pages: { page: number; items: Item[]; ads?: Ad[] }[] = q.data?.pages ?? [];
  const markAll = useMarkAllRead();
  const confirmMarkAll = () => {
    // Up to when the list was loaded: posts that came in since stay unread.
    const before = new Date(threads.data?.pages[0]?.at ?? threads.dataUpdatedAt);
    Alert.alert(sf.markAll.title, sf.markAll.text, [
      { text: sf.markAll.cancel, style: 'cancel' },
      {
        text: sf.markAll.action,
        onPress: () =>
          markAll.mutate(before, {
            onSuccess: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
          }),
      },
    ]);
  };
  const { event, close: closeEvent } = useEvent();
  const filters = useContentFilters();
  const hidden = (x: Item) =>
    'title' in x && 'author' in x && filters.hides((x as { author?: { id: number } }).author?.id, String(x.title));
  const shown = (guest ? [] : pages).map((p) => ({ ...p, items: p.items.filter((x) => !hidden(x)) }));
  const items = shown.flatMap((p) => p.items);
  const rows = shown.flatMap((p) => withAds<Item>(p.items, p.ads, String(p.page), p.page));

  return (
    <FlashList<FeedRow>
      ref={list}
      // Header content (banners, chips, states) changes height after rows load: keep the top in view.
      maintainVisibleContentPosition={{ disabled: true }}
      key={tab}
      data={rows}
      style={{ backgroundColor: t.colors.bg }}
      // iOS native tabs inset scroll views automatically; Android needs the status bar inset.
      contentContainerStyle={{
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + t.space.s,
        paddingHorizontal: t.space.l,
        paddingBottom: 140,
      }}
      contentInsetAdjustmentBehavior="automatic"
      keyExtractor={(x) => (isAdSlot(x) ? x.adKey : `${isMedia(x) ? 'm' : 't'}${x.id}`)}
      getItemType={(x) => (isAdSlot(x) ? 'ad' : isMedia(x) ? 'media' : 'thread')}
      refreshControl={
        guest ? undefined : (
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        )
      }
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={st.head}>
          <View style={st.titleRow}>
            <TabTitle title={sf.title} />
            <IconButton
              icon="messages"
              label={s.forums.messages}
              badge={dmUnread}
              onPress={() => router.push('/messages')}
            />
          </View>
          <AccountStatusBanner />
          <SegmentedTabs options={TABS} value={tab} onChange={setTab} />
          {tab === 'new' && event && <AdCard ads={[event]} path="/" onClose={closeEvent} />}
          {tab === 'unread' && !guest && items.length > 0 && (
            <View style={st.titleRow}>
              <Text variant="subhead" color="ink3" tabular style={st.flex}>
                {sf.unreadCount(items.length, !!q.hasNextPage)}
              </Text>
              <Button
                small
                variant="tonal"
                icon="markRead"
                title={sf.markAll.action}
                loading={markAll.isPending}
                onPress={confirmMarkAll}
              />
            </View>
          )}
          {tab === 'unread' && markAll.isError && (
            <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
              {errorMessage(markAll.error)}
            </Text>
          )}
          {/* The list remounts per tab: states shown at once stay put, ones arriving after a load fade in. */}
          <LayoutAnimationConfig skipEntering>
            {guest && checking ? (
              <SessionChecking />
            ) : guest ? (
              <EmptyState
                icon="key"
                title={tab === 'unread' ? sf.guest.unread : sf.guest.watched}
                text={sf.guest.text}
                action={sf.guest.action}
                onAction={() => router.push('/login')}
              />
            ) : q.isPending ? (
              <CardsSkeleton />
            ) : q.isError && !q.data ? (
              <EmptyState
                icon="error"
                title={sf.loadError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            ) : !items.length ? (
              <EmptyState icon="check" title={sf.empty[tab]} text={sf.emptyText} />
            ) : null}
          </LayoutAnimationConfig>
        </View>
      }
      ItemSeparatorComponent={() => <View style={st.gap} />}
      renderItem={({ item }) =>
        isAdSlot(item) ? (
          <AdCard key={item.adKey} ads={item.ads} path="/whats-new/posts/" />
        ) : isMedia(item) ? (
          <MediaCard item={item} />
        ) : (
          <ThreadCard thread={item} jump={tab === 'unread' || item.unread} />
        )
      }
      ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={st.more} color={t.colors.ink3} /> : null}
    />
  );
}

/** `jump`: open at the first unread post (always on the Unread tab). */
function ThreadCard({ thread, jump }: { thread: ThreadSummary; jump: boolean }) {
  const st = useStyles();
  const lp = thread.lastPost;
  const who = lp?.user ?? thread.author;
  const meta = [who?.name, ago(lp?.date ?? thread.startDate)].filter(Boolean).join(' · ');
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[
        thread.unread && s.common.unread,
        thread.forum?.title,
        thread.title,
        meta,
        thread.replies !== undefined && s.common.posts(thread.replies + 1),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={() => router.push({ pathname: '/thread/[id]', params: { id: thread.id, unread: jump ? 1 : 0 } })}
      style={({ pressed }) => [st.card, pressed && st.pressed]}
    >
      {(!!thread.forum || thread.unread) && (
        <View style={st.top}>
          {!!thread.forum && (
            <View style={st.forumChip}>
              <Text variant="footnote" weight="600" color="onContainer" numberOfLines={1}>
                {thread.forum.title}
              </Text>
            </View>
          )}
          <View style={st.flex} />
          {thread.unread && (
            <View style={st.newPill}>
              <Text variant="footnote" weight="700" color="onAction">
                {sf.newPill}
              </Text>
            </View>
          )}
        </View>
      )}
      <Text variant="headline" weight={thread.unread ? '700' : '500'}>
        {thread.title}
      </Text>
      {!!meta && (
        <View style={st.meta}>
          {!!who && <Avatar name={who.name} url={who.avatarUrl} size={28} />}
          <Text variant="footnote" color="ink2" style={st.flex}>
            {meta}
          </Text>
          <PostCount replies={thread.replies} />
        </View>
      )}
    </Pressable>
  );
}

function MediaCard({ item }: { item: MediaSummary }) {
  const st = useStyles();
  const meta = [item.author?.name, ago(item.date)].filter(Boolean).join(' · ');
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="link"
      accessibilityLabel={[sf.media, item.title, meta].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/media/[id]', params: { id: item.id } })}
      style={({ pressed }) => [st.card, st.mediaCard, pressed && st.pressed]}
    >
      {item.thumbnailUrl ? (
        <Image
          source={item.thumbnailUrl}
          style={st.thumb}
          recyclingKey={item.thumbnailUrl}
          cachePolicy="memory-disk"
          accessible={false}
        />
      ) : (
        <View style={st.thumb} />
      )}
      <View style={[st.flex, st.mediaText]}>
        <Text variant="headline" weight="600">
          {item.title}
        </Text>
        {!!meta && (
          <Text variant="footnote" color="ink2">
            {meta}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

function CardsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={[st.card, st.skelCard]}>
          <Skeleton width="40%" height={14} />
          <Skeleton width="90%" height={18} />
          <Skeleton width="60%" height={12} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  head: { gap: t.space.l, paddingBottom: t.space.l },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  gap: { height: t.space.m },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.space.l,
    gap: t.space.s,
    ...t.elevation.card,
  },
  pressed: { backgroundColor: t.colors.fill },
  top: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  forumChip: {
    flexShrink: 1,
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.container,
  },
  newPill: {
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.action,
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, marginTop: t.space.xs },
  mediaCard: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  mediaText: { gap: t.space.xs },
  thumb: { width: 72, height: 72, borderRadius: t.radius.tile, backgroundColor: t.colors.fill },
  more: { marginTop: t.space.l },
  skel: { gap: t.space.m },
  skelCard: { gap: t.space.m },
}));
