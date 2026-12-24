import { FlashList } from '@shopify/flash-list';
import { SessionChecking } from '@/features/account/SessionChecking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { usePullRefresh } from '@/lib/usePullRefresh';
import type { Alert, ConversationSummary } from 'scubatalk-sdk';
import { AlertRow } from '@/features/alerts/AlertsScreen';
import { alertKind, isMessageAlert } from '@/features/alerts/format';
import { useAlerts } from '@/features/alerts/queries';
import { useContentFilters } from '@/features/safety/filters';
import { ago } from '@/lib/format';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s as app } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Chip, EmptyState, Icon, IconButton, ScreenHeader, Skeleton, Text, UnreadDot } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { useUnreadConversations } from './alerts';
import { type MessageFilter, useConversations } from './queries';
import { sMessages as s } from './strings';

type Row = ConversationSummary | Alert;

export function MessagesScreen() {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn, checking, user } = useSession();
  const [filter, setFilter] = useState<MessageFilter | 'alerts'>('all');
  const alertsOn = filter === 'alerts';
  const conversations = useConversations(alertsOn ? 'all' : filter, loggedIn && !alertsOn);
  // Fetched only when asked for: listing alerts marks them all as seen on ScubaBoard.
  const alerts = useAlerts(loggedIn && alertsOn);
  const q = alertsOn ? alerts : conversations;
  const pull = usePullRefresh(
    () => {
      void queryClient.invalidateQueries({ queryKey: ['messageAlerts'] });
      return q.refetch();
    },
    alertsOn ? ['alerts'] : ['conversations', filter],
  );
  const content = useContentFilters();
  const messageAlerts = (alerts.data?.pages.flatMap((p) => p.items) ?? []).filter(
    (a) => isMessageAlert(a) && !content.hides(a.user?.id, a.text),
  );
  const newAlerts = messageAlerts.filter((a) => a.unread).length;
  // Also behind the Unread filter: ScubaBoard's own leaves out conversations with only a new reaction.
  const all = useConversations('all', loggedIn && !alertsOn);
  const known = new Map(
    [...(all.data?.pages ?? []), ...(conversations.data?.pages ?? [])].flatMap((p) => p.items).map((c) => [c.id, c]),
  );
  const { alerts: alerted, count: unread } = useUnreadConversations([...known.values()]);
  const listed = conversations.data?.pages.flatMap((p) => p.items) ?? [];
  const extra =
    filter === 'unread' && conversations.data
      ? [...known.values()].filter((c) => alerted.has(c.id) && !listed.some((x) => x.id === c.id))
      : [];
  const rows: Row[] = alertsOn
    ? messageAlerts
    : extra.length
      ? [...listed, ...extra].sort((a, b) => (b.lastMessage?.date ?? 0) - (a.lastMessage?.date ?? 0))
      : listed;

  const filters: { value: MessageFilter | 'alerts'; label: string; a11y: string }[] = [
    { value: 'all', label: s.all, a11y: s.all },
    { value: 'unread', label: s.unread(unread), a11y: unread ? `${app.common.unread}, ${unread}` : app.common.unread },
    { value: 'starred', label: s.starred, a11y: s.starred },
    { value: 'alerts', label: s.alerts(newAlerts), a11y: s.alerts(newAlerts) },
  ];

  return (
    <View style={st.screen}>
      <ScreenHeader
        actions={
          loggedIn && (
            <View style={st.compose}>
              <IconButton
                icon="edit"
                label={s.compose}
                tone="none"
                color="onAction"
                onPress={() => guardWrite() && router.push({ pathname: '/compose', params: { mode: 'newdm' } })}
              />
            </View>
          )
        }
      />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={loggedIn ? rows : []}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 160 }}
        refreshControl={
          loggedIn ? (
            <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
          ) : undefined
        }
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="largeTitle" accessibilityRole="header">
              {s.title}
            </Text>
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
            ) : (
              <>
                <View style={st.chips}>
                  {filters.map((f) => (
                    <Chip
                      key={f.value}
                      label={f.label}
                      accessibilityLabel={f.a11y}
                      strong={filter === f.value}
                      onPress={() => setFilter(f.value)}
                    />
                  ))}
                </View>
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
                {q.isSuccess && rows.length === 0 && (
                  <EmptyState
                    icon={alertsOn ? 'alerts' : 'messages'}
                    title={alertsOn ? s.noAlerts : s.empty}
                    text={alertsOn ? s.noAlertsText : s.emptyText}
                    action={alertsOn && q.hasNextPage ? s.olderAlerts : undefined}
                    onAction={() => void q.fetchNextPage()}
                  />
                )}
              </>
            )}
          </View>
        }
        renderItem={({ item, index }) =>
          'participants' in item ? (
            <ConversationRow
              c={item}
              alert={alerted.get(item.id)}
              me={user?.id}
              starred={filter === 'starred'}
              first={index === 0}
              last={index === rows.length - 1}
            />
          ) : (
            <AlertRow alert={item} first={index === 0} last={index === rows.length - 1} />
          )
        }
      />
    </View>
  );
}

function ConversationRow({
  c,
  alert,
  me,
  starred,
  first,
  last,
}: {
  c: ConversationSummary;
  /** An unread alert about it: unread too, and the row says why. */
  alert?: Alert;
  me?: number;
  starred: boolean;
  first: boolean;
  last: boolean;
}) {
  const t = useTheme();
  const st = useStyles();
  const others = c.participants.filter((p) => p.id !== me);
  const shown = others.length ? others : c.participants;
  const people = s.withYou(others.map((p) => p.name));
  const time = ago(c.lastMessage?.date ?? c.startDate);
  const unread = c.unread || !!alert;
  const lastBy =
    !c.unread && alert?.user && alertKind(alert.text) === 'reaction'
      ? s.reactedToYou(alert.user.name)
      : c.lastMessage?.user && s.lastBy(c.lastMessage.user.id === me ? s.you : c.lastMessage.user.name);
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[unread && app.common.unread, starred && s.starredLabel, c.title, people, lastBy, time]
        .filter(Boolean)
        .join(', ')}
      onPress={() =>
        router.push({
          pathname: '/conversation/[id]',
          params: { id: c.id, n: c.participantCount ?? c.participants.length, title: c.title },
        })
      }
      style={({ pressed }) => [
        st.row,
        unread && st.unread,
        first && st.top,
        last && st.bottom,
        !last && st.divider,
        pressed && { backgroundColor: t.colors.fill },
      ]}
    >
      <View style={st.avatars}>
        <Avatar name={shown[0]?.name ?? '?'} url={shown[0]?.avatarUrl} size={t.size.avatarMd} />
        {shown.length > 1 && (
          <View style={st.second}>
            <Avatar name={shown[1].name} url={shown[1].avatarUrl} size={t.size.avatarSm} />
          </View>
        )}
      </View>
      <View style={st.body}>
        <View style={st.line}>
          <Text variant="headline" weight={unread ? '700' : '600'} numberOfLines={1} style={st.flex}>
            {c.title}
          </Text>
          <Text variant="footnote" weight={unread ? '700' : '400'} color={unread ? 'actionText' : 'ink3'} tabular>
            {time}
          </Text>
        </View>
        <Text variant="footnote" color="ink2" numberOfLines={1}>
          {people}
        </Text>
        <View style={st.line}>
          <Text variant="subhead" color="ink2" numberOfLines={1} style={st.flex}>
            {lastBy ?? s.replies(c.replies ?? 0)}
          </Text>
          {c.locked && <Icon name="lock" size={14} color="ink3" />}
          {unread ? <UnreadDot size={10} /> : starred && <Icon name="star" size={16} color="harbour" filled />}
        </View>
      </View>
    </Pressable>
  );
}

function RowsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width={38} height={38} radius={19} />
          <View style={st.skelText}>
            <Skeleton width="80%" height={16} />
            <Skeleton width="40%" height={12} />
            <Skeleton width="60%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  compose: { backgroundColor: t.colors.action, borderRadius: t.radius.button, ...t.elevation.control },
  head: { gap: t.space.l, paddingBottom: t.space.l },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  row: { flexDirection: 'row', gap: t.space.m, padding: t.space.l, backgroundColor: t.colors.surface },
  unread: { backgroundColor: t.colors.unreadRow },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
  avatars: { width: t.size.avatarMd + t.space.s, minHeight: t.size.avatarMd + t.space.s },
  second: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderRadius: t.radius.chip,
    borderWidth: 2,
    borderColor: t.colors.surface,
  },
  body: { flex: 1, gap: t.space.xxs },
  line: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  skel: { gap: t.space.l },
  skelRow: { flexDirection: 'row', gap: t.space.m, alignItems: 'center' },
  skelText: { flex: 1, gap: t.space.s },
}));
