import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Category, ForumNode } from 'scubatalk-sdk';
import { ago } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { AdCard } from '@/features/ads/AdCard';
import { type AdSlot, placeAds } from '@/features/ads/placement';
import { su, SUPPORTER_FORUM } from '@/features/support/strings';
import { useSupporter } from '@/features/support/support';
import { useForumList } from '@/sdk/hooks';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { EmptyState, Icon, ListGroup, Row, Skeleton, TabTitle, Text, UnreadDot, useTabScrollToTop } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { ChatEntry } from '@/features/chat/ChatEntry';
import { sm } from '@/features/media/strings';
import { sr } from '@/features/resources/strings';
import { WatchedCarousel } from './WatchedCarousel';

type Item =
  | { kind: 'header' }
  | { kind: 'category'; cat: Category; open: boolean }
  | { kind: 'forum'; forum: ForumNode; first: boolean; last: boolean }
  | ({ kind: 'ad' } & AdSlot);

const isSupporterForum = (f: ForumNode): boolean =>
  f.id === SUPPORTER_FORUM || f.subforums.some((x) => x.id === SUPPORTER_FORUM);

export function ForumsHome() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const q = useForumList();
  const supporter = useSupporter();
  // Supporters always find their forum here, even if ScubaBoard's list leaves it out.
  const supporterForum =
    !!supporter.badge && !!q.data && !q.data.categories.some((c) => c.forums.some(isSupporterForum));
  const list = useTabScrollToTop<FlashListRef<Item>>();
  const pull = usePullRefresh(q.refetch);
  const [closed, setClosed] = useState<Set<number>>(new Set());

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [{ kind: 'header' }];
    // One banner, after the first group. No more: people come here to pick a forum.
    const banner = placeAds(q.data?.ads).first;
    for (const [n, cat] of (q.data?.categories ?? []).entries()) {
      if (n === 1 && banner.length) out.push({ kind: 'ad', adKey: 'ad-forums', ads: banner });
      const open = !closed.has(cat.id);
      out.push({ kind: 'category', cat, open });
      if (!open) continue;
      const forums = cat.forums.filter((f) => f.type === 'forum');
      forums.forEach((forum, i) => out.push({ kind: 'forum', forum, first: i === 0, last: i === forums.length - 1 }));
    }
    return out;
  }, [q.data, closed]);

  const toggle = (id: number) =>
    setClosed((c) => {
      const n = new Set(c);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <FlashList
      ref={list}
      // Header content (banners, chips, states) changes height after rows load: keep the top in view.
      maintainVisibleContentPosition={{ disabled: true }}
      data={items}
      style={{ backgroundColor: t.colors.bg }}
      // iOS native tabs inset scroll views automatically; Android needs the status bar inset.
      contentContainerStyle={{
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + t.space.s,
        paddingHorizontal: t.space.l,
        paddingBottom: 140,
      }}
      contentInsetAdjustmentBehavior="automatic"
      getItemType={(i) => i.kind}
      keyExtractor={(i) =>
        i.kind === 'header'
          ? 'h'
          : i.kind === 'ad'
            ? i.adKey
            : i.kind === 'category'
              ? `c${i.cat.id}`
              : `f${i.forum.id}`
      }
      refreshControl={
        <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
      }
      renderItem={({ item }) => {
        if (item.kind === 'header')
          return (
            <View>
              <View style={st.titleRow}>
                <TabTitle title={s.forums.title} />
              </View>
              <WatchedCarousel />
              <ChatEntry />
              <ListGroup style={st.browse}>
                {supporterForum && (
                  <Row
                    title={su.forum}
                    icon="lock"
                    chevron
                    onPress={() =>
                      router.push({ pathname: '/forum/[id]', params: { id: SUPPORTER_FORUM, title: su.forum } })
                    }
                  />
                )}
                <Row title={sm.entry} icon="photo" chevron onPress={() => router.push('/media')} />
                <Row title={sr.title} icon="list" chevron onPress={() => router.push('/resources')} />
              </ListGroup>
              {q.isPending && <ListSkeleton />}
              {q.isError && !q.data && (
                <EmptyState
                  icon="error"
                  title={s.forums.loadError}
                  text={errorMessage(q.error)}
                  action={s.common.retry}
                  onAction={() => q.refetch()}
                />
              )}
            </View>
          );
        if (item.kind === 'ad')
          return (
            <View style={st.ad}>
              <AdCard ads={item.ads} path="/forums/" />
            </View>
          );
        if (item.kind === 'category') {
          const n = item.cat.forums.filter((f) => f.type === 'forum').length;
          return (
            <Pressable
              unstable_pressDelay={ROW_PRESS_DELAY}
              accessibilityRole="button"
              accessibilityState={{ expanded: item.open }}
              accessibilityLabel={`${item.cat.title}, ${s.forums.forumsCount(n)}`}
              accessibilityHint={item.open ? s.forums.collapse(item.cat.title) : s.forums.expand(item.cat.title)}
              onPress={() => toggle(item.cat.id)}
              style={st.category}
            >
              <View style={[st.catTile, { backgroundColor: t.colors.navy }]}>
                <Icon name="forums" size={16} color="onNavy" filled />
              </View>
              <Text variant="title3" style={st.flex}>
                {item.cat.title}
              </Text>
              <Text variant="subhead" color="ink3">
                {s.forums.forumsCount(n)}
              </Text>
              <Icon name={item.open ? 'collapse' : 'expand'} size={14} color="iconMuted" />
            </Pressable>
          );
        }
        return <ForumRow forum={item.forum} first={item.first} last={item.last} />;
      }}
    />
  );
}

function ForumRow({ forum, first, last }: { forum: ForumNode; first: boolean; last: boolean }) {
  const t = useTheme();
  const st = useStyles();
  const lp = forum.lastPost;
  const line = [lp?.threadTitle, lp?.user?.name, ago(lp?.date)].filter(Boolean).join(' · ');
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[forum.unread && s.common.unread, forum.title, line].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/forum/[id]', params: { id: forum.id, title: forum.title } })}
      style={({ pressed }) => [
        st.forum,
        first && st.top,
        last && st.bottom,
        !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
        pressed && { backgroundColor: t.colors.fill },
      ]}
    >
      <View style={[st.tile, { backgroundColor: forum.unread ? t.colors.container : t.colors.fill }]}>
        <Icon name="forum" filled={forum.unread} color={forum.unread ? 'navy' : 'iconMuted'} />
      </View>
      <View style={st.flex}>
        <Text variant="headline" weight={forum.unread ? '700' : '500'}>
          {forum.title}
        </Text>
        {!!line && (
          <Text variant="footnote" color="ink2" numberOfLines={1}>
            {line}
          </Text>
        )}
      </View>
      {forum.unread && <UnreadDot size={10} />}
      <Icon name="chevron" size={14} color="iconMuted" />
    </Pressable>
  );
}

function ListSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skeleton}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width={44} height={44} radius={14} />
          <View style={st.flex}>
            <Skeleton width="50%" height={16} />
            <Skeleton width="85%" height={12} style={{ marginTop: 8 }} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, marginBottom: t.space.l },
  browse: { marginTop: t.space.l },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    paddingTop: t.space.xxl,
    paddingBottom: t.space.m,
    minHeight: t.size.touchMin,
  },
  catTile: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  forum: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    padding: t.space.l,
    backgroundColor: t.colors.surface,
  },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  tile: {
    width: t.size.iconTile,
    height: t.size.iconTile,
    borderRadius: t.radius.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ad: { marginTop: t.space.l },
  skeleton: { gap: t.space.l, marginTop: t.space.xxl },
  skelRow: { flexDirection: 'row', gap: t.space.m, alignItems: 'center' },
}));
