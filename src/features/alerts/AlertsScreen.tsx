import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { PushPrompt } from '@/features/push/PushPrompt';
import { SessionChecking } from '@/features/account/SessionChecking';
import { useContentFilters } from '@/features/safety/filters';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Alert, resolveLink } from 'scubatalk-sdk';
import { openLink } from '@/features/content/links';
import { ago } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { s as app } from '@/strings';
import { makeStyles, reactions, type ThemeColors, useTheme } from '@/theme';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Icon,
  type IconName,
  Skeleton,
  TabTitle,
  Text,
  UnreadDot,
  useTabScrollToTop,
} from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { type AlertKind, alertKind, alertParts, dayLabel, groupByDay, isMessageAlert } from './format';
import { useAlerts, useMarkAllAlertsRead, useToggleAlertRead } from './queries';
import { sAlerts as s } from './strings';

type Item =
  | { kind: 'header' }
  | { kind: 'day'; label: string }
  | { kind: 'alert'; alert: Alert; first: boolean; last: boolean };

const reactionColor = (id: (typeof reactions)[number]['id']) => reactions.find((r) => r.id === id)?.color;

/** Type badge on the actor's avatar: icon and a token colour (palette role or reaction colour). */
const badges: Record<AlertKind, { icon: IconName; color: (c: ThemeColors) => string | undefined }> = {
  quote: { icon: 'quote', color: (c) => c.harbour },
  mention: { icon: 'mention', color: () => reactionColor('confusing') },
  reaction: { icon: 'react', color: () => reactionColor('thanks') },
  reply: { icon: 'reply', color: (c) => c.success },
  follow: { icon: 'follow', color: () => reactionColor('funny') },
  other: { icon: 'alerts', color: (c) => c.ink3 },
};

const openAlert = (url: string) => openLink(resolveLink(url));

export function AlertsScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn, checking, visitor } = useSession();
  const q = useAlerts(loggedIn);
  const list = useTabScrollToTop<FlashListRef<Item>>();
  const pull = usePullRefresh(q.refetch, ['alerts']);
  const markAll = useMarkAllAlertsRead();
  const filters = useContentFilters();

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [{ kind: 'header' }];
    const alerts = (q.data?.pages.flatMap((p) => p.items) ?? []).filter(
      (a) => !isMessageAlert(a) && !filters.hides(a.user?.id, a.text),
    );
    for (const g of groupByDay(alerts, (a) => a.date)) {
      if (g.ts) out.push({ kind: 'day', label: dayLabel(g.ts, s) });
      g.items.forEach((alert, i) => out.push({ kind: 'alert', alert, first: i === 0, last: i === g.items.length - 1 }));
    }
    return out;
  }, [q.data, filters]);
  const empty = loggedIn && q.isSuccess && items.length === 1;
  const messageAlerts = q.data?.pages.flatMap((p) => p.items).filter((a) => a.unread && isMessageAlert(a)).length ?? 0;

  return (
    <FlashList
      ref={list}
      // Header content (banners, chips, states) changes height after rows load: keep the top in view.
      maintainVisibleContentPosition={{ disabled: true }}
      data={items}
      style={st.screen}
      // iOS native tabs inset scroll views automatically; Android needs the status bar inset.
      contentContainerStyle={{
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + t.space.s,
        paddingHorizontal: t.space.l,
        paddingBottom: 140,
      }}
      contentInsetAdjustmentBehavior="automatic"
      getItemType={(i) => i.kind}
      keyExtractor={(i, n) => (i.kind === 'alert' ? `a${i.alert.id}` : `${i.kind}${n}`)}
      refreshControl={
        loggedIn ? (
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        ) : undefined
      }
      onEndReached={() => {
        if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
      }}
      renderItem={({ item }) => {
        if (item.kind === 'header')
          return (
            <View style={st.head}>
              <View style={st.titleRow}>
                <TabTitle title={s.title} />
                {loggedIn && (
                  <Button
                    small
                    variant="tonal"
                    title={s.markAllRead}
                    loading={markAll.isPending}
                    onPress={() => markAll.mutate()}
                  />
                )}
              </View>
              <PushPrompt />
              {!loggedIn && checking ? (
                <SessionChecking />
              ) : !loggedIn ? (
                <EmptyState
                  icon="alerts"
                  title={s.guestTitle}
                  text={s.guestText}
                  action={s.login}
                  onAction={() => router.push('/login')}
                />
              ) : (
                <>
                  {markAll.isError && (
                    <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
                      {errorMessage(markAll.error)}
                    </Text>
                  )}
                  <MessagesCard count={visitor.conversationsUnread} alerts={messageAlerts} />
                  {q.isPending && <RowsSkeleton />}
                  {q.isError && !q.data && (
                    <EmptyState
                      icon="error"
                      title={s.loadError}
                      text={errorMessage(q.error)}
                      action={app.common.retry}
                      onAction={() => void q.refetch()}
                    />
                  )}
                  {empty && <EmptyState icon="check" title={s.empty} text={s.emptyText} />}
                </>
              )}
            </View>
          );
        if (item.kind === 'day')
          return (
            <Text variant="subhead" weight="700" color="ink2" accessibilityRole="header" style={st.day}>
              {item.label}
            </Text>
          );
        return <AlertRow alert={item.alert} first={item.first} last={item.last} />;
      }}
    />
  );
}

/** `alerts`: unread alerts about direct messages, which this tab leaves out. */
function MessagesCard({ count, alerts }: { count: number; alerts: number }) {
  const t = useTheme();
  const text = [s.unreadConversations(count), alerts > 0 && s.messageAlerts(alerts)].filter(Boolean).join(' · ');
  const st = useStyles();
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={`${s.messages}, ${text}`}
      onPress={() => router.push('/messages')}
      style={({ pressed }) => [st.card, pressed && st.pressed]}
    >
      <View style={st.cardTile}>
        <Icon name="messages" color="onNavy" />
      </View>
      <View style={st.flex}>
        <Text variant="headline" color="onNavy">
          {s.messages}
        </Text>
        <Text variant="subhead" color="onNavyMuted">
          {text}
        </Text>
      </View>
      <Badge count={count} ring={t.colors.navy} />
    </Pressable>
  );
}

export function AlertRow({ alert, first, last }: { alert: Alert; first: boolean; last: boolean }) {
  const t = useTheme();
  const st = useStyles();
  const toggle = useToggleAlertRead();
  const toggleLabel = alert.unread ? s.markRead : s.markUnread;
  const tone = alert.unread ? 'ink' : 'ink2';
  const kind = alertKind(alert.text);
  const parts = alertParts(alert.text, alert.user?.name);
  const badge = badges[kind];
  const url = alert.url;
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole={url ? 'button' : undefined}
      accessibilityLabel={[alert.unread && app.common.unread, s.kind[kind], alert.text, ago(alert.date)]
        .filter(Boolean)
        .join(', ')}
      accessibilityActions={[{ name: 'longpress', label: toggleLabel }]}
      onAccessibilityAction={() => toggle.mutate(alert)}
      onPress={
        url
          ? () => {
              // Like the site, opening an alert reads it.
              if (alert.unread) toggle.mutate(alert);
              void openAlert(url);
            }
          : undefined
      }
      onLongPress={() => toggle.mutate(alert)}
      style={({ pressed }) => [
        st.row,
        alert.unread && st.unread,
        first && st.top,
        last && st.bottom,
        !last && st.divider,
        pressed && { backgroundColor: t.colors.fill },
      ]}
    >
      <View>
        <Avatar name={alert.user?.name ?? '?'} url={alert.user?.avatarUrl} size={t.size.avatarLg} />
        <View style={[st.badge, { backgroundColor: badge.color(t.colors) }]}>
          <Icon name={badge.icon} size={11} color="onHarbour" filled />
        </View>
      </View>
      <View style={st.body}>
        {/* Read alerts' text steps back, so unread ones stand out (feedback #102). */}
        <Text variant="subhead" color={tone}>
          {!!parts.actor && (
            <Text variant="subhead" weight="700" color={tone}>
              {parts.actor}
            </Text>
          )}
          {parts.middle}
          {!!parts.target && (
            <Text variant="subhead" weight="700" color={tone}>
              {parts.target}
            </Text>
          )}
          {parts.end}
        </Text>
        <Text variant="footnote" color="ink3" tabular>
          {ago(alert.date)}
        </Text>
      </View>
      {alert.unread && (
        <View style={st.dot}>
          <UnreadDot size={10} />
        </View>
      )}
    </Pressable>
  );
}

function RowsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width={44} height={44} radius={22} />
          <View style={st.skelText}>
            <Skeleton width="90%" height={16} />
            <Skeleton width="30%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  head: { gap: t.space.l },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    backgroundColor: t.colors.navy,
    borderRadius: t.radius.card,
    padding: t.space.l,
    minHeight: t.size.touchMin,
  },
  pressed: { opacity: 0.85 },
  cardTile: {
    width: t.size.iconTile,
    height: t.size.iconTile,
    borderRadius: t.radius.tile,
    backgroundColor: t.colors.harbour,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: { marginTop: t.space.xxl, marginBottom: t.space.s, paddingHorizontal: t.space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.space.m,
    padding: t.space.l,
    backgroundColor: t.colors.surface,
  },
  unread: { backgroundColor: t.colors.unreadRow },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: t.space.xs },
  dot: { paddingTop: t.space.s },
  skel: { gap: t.space.l, marginTop: t.space.s },
  skelRow: { flexDirection: 'row', gap: t.space.m, alignItems: 'center' },
  skelText: { flex: 1, gap: t.space.s },
}));
