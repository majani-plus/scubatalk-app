import { FlashList, type FlashListRef } from '@shopify/flash-list';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardHandler } from 'react-native-keyboard-controller';
import Animated, { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { type ChatMessage, isScubaTalkError, markdownToHtml, parseContent, toPlainText } from 'scubatalk-sdk';
import { SessionChecking } from '@/features/account/SessionChecking';
import { dayLabel, groupByDay } from '@/features/alerts/format';
import { sAlerts } from '@/features/alerts/strings';
import { PostContent, PostErrorBoundary } from '@/features/content/PostContent';
import { useContentFilters } from '@/features/safety/filters';
import { ago } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s as app } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  ActionSheet,
  Avatar,
  Button,
  Chip,
  EmptyState,
  fadeIn,
  IconButton,
  type SheetAction,
  Skeleton,
  Text,
} from '@/ui';
import { useSendWait } from '@/lib/useSendWait';
import { ChatComposer } from './ChatComposer';
import { ChatReportSheet } from './ChatReportSheet';
import { ChatUsersSheet } from './ChatUsersSheet';
import { likeChat, loadOlder, type Pending, roomUsers, sendChat, unsettled, useChatPoll, useChatRoom } from './queries';
import { sChat as s } from './strings';

type Item =
  | { kind: 'day'; label: string }
  | { kind: 'msg'; m: ChatMessage; cont: boolean }
  | { kind: 'pending'; p: Pending };

/** The site shows this many messages; a full page means there may be older ones. */
const PAGE = 25;
/** Messages from the same member within this many seconds share one name and avatar. */
const RUN = 5 * 60;

/**
 * The site chat: one public room, newest at the bottom, a chat bar to write. New messages come from a
 * gentle poll while the screen is open (see useChatPoll). A sent message shows at once, then gives way
 * to the real one when the site echoes it.
 */
export function ChatScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn, checking, user } = useSession();
  const q = useChatRoom(loggedIn);
  const room = q.data;
  const poll = useChatPoll(loggedIn && !!room);
  const [menu, setMenu] = useState<ChatMessage>();
  const [reporting, setReporting] = useState<number>();
  const [usersOpen, setUsersOpen] = useState(false);
  const users = useMemo(() => roomUsers(room), [room]);
  const [more, setMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);

  const [pending, setPending] = useState<Pending[]>([]);
  const [wait, setWait] = useSendWait('chat.send');

  const messages = useMemo(() => room?.messages ?? [], [room]);
  const shown = useMemo(() => unsettled(pending, messages, user?.id), [pending, messages, user?.id]);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    for (const g of groupByDay(messages, (m) => m.date)) {
      if (g.ts) out.push({ kind: 'day', label: dayLabel(g.ts, sAlerts) });
      g.items.forEach((m, i) => {
        const prev = g.items[i - 1];
        const cont = !!prev && !prev.bot && !m.bot && prev.user?.id === m.user?.id && m.date - prev.date < RUN;
        out.push({ kind: 'msg', m, cont });
      });
    }
    for (const p of shown) out.push({ kind: 'pending', p });
    return out;
  }, [messages, shown]);

  const list = useRef<FlashListRef<Item>>(null);
  const toEnd = () => list.current?.scrollToEnd({ animated: true });
  // Only when it opens: a drag-to-dismiss you let go of brings it back up without moving the list.
  const keyboardUp = useSharedValue(false);
  useKeyboardHandler({
    onEnd: (e) => {
      'worklet';
      if (e.height > 0 && !keyboardUp.get()) scheduleOnRN(toEnd);
      keyboardUp.set(e.height > 0);
    },
  });

  const patchPending = (key: string, change: Partial<Pending>) =>
    setPending((xs) => xs.map((x) => (x.key === key ? { ...x, ...change } : x)));
  async function deliver(p: Pending) {
    patchPending(p.key, { status: 'sending', error: undefined });
    try {
      await sendChat(p.html);
      patchPending(p.key, { status: 'sent' });
    } catch (e) {
      if (isScubaTalkError(e, 'RATE_LIMITED') && e.retryAfter) {
        setWait(Math.ceil(e.retryAfter));
        patchPending(p.key, { status: 'failed', error: s.flood(Math.ceil(e.retryAfter)) });
      } else if (isScubaTalkError(e) && e.outcome === 'unknown') {
        // No retry: it may have landed, and the next poll settles it if so.
        patchPending(p.key, { status: 'unknown', error: s.maybeSent });
      } else {
        patchPending(p.key, { status: 'failed', error: `${s.notSent} ${errorMessage(e)}` });
      }
    }
    poll.kick();
  }
  const send = (text: string) => {
    const p: Pending = {
      key: `p${Date.now()}`,
      text,
      html: markdownToHtml(text),
      after: room?.lastId ?? 0,
      status: 'sending',
    };
    setPending((xs) => [...xs, p]);
    void deliver(p);
    requestAnimationFrame(toEnd);
  };

  const older = async () => {
    const first = messages[0];
    if (!first || loadingOlder) return;
    setLoadingOlder(true);
    try {
      setMore(await loadOlder(first.id));
    } catch (e) {
      Alert.alert(s.loadError, errorMessage(e));
    } finally {
      setLoadingOlder(false);
    }
  };

  const actions: SheetAction[] = menu
    ? [
        ...(menu.canLike
          ? [
              {
                icon: 'like' as const,
                label: menu.liked ? s.unlike : s.like,
                run: async () => {
                  if (!guardWrite()) return;
                  try {
                    await likeChat(menu.id);
                    void Haptics.selectionAsync();
                  } catch (e) {
                    Alert.alert(s.likeFailed, errorMessage(e));
                  }
                },
              },
            ]
          : []),
        {
          icon: 'quote',
          label: s.copy,
          run: async () => {
            await Clipboard.setStringAsync(toPlainText(parseContent(menu.html)));
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
        ...(menu.canReport
          ? [{ icon: 'report' as const, label: s.report, destructive: true, run: () => setReporting(menu.id) }]
          : []),
      ]
    : [];

  return (
    <View style={st.screen}>
      <View style={[st.header, { paddingTop: insets.top + t.space.xs }]}>
        <IconButton
          icon="back"
          label={app.common.back}
          tone="none"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <View style={st.flex} accessible accessibilityRole="header">
          <Text variant="headline" numberOfLines={1}>
            {room?.name || s.title}
          </Text>
        </View>
        {!!room && (
          <Chip
            icon="me"
            label={s.here(users.length)}
            accessibilityLabel={s.hereLabel(users.length)}
            onPress={() => setUsersOpen(true)}
          />
        )}
      </View>

      <KeyboardAvoidingView behavior="padding" style={st.flex}>
        {!loggedIn && checking ? (
          <SessionChecking />
        ) : !loggedIn ? (
          <EmptyState
            icon="forums"
            title={s.guestTitle}
            text={s.guestText}
            action={s.login}
            onAction={() => router.push('/login')}
          />
        ) : (
          <FlashList
            ref={list}
            data={items}
            maintainVisibleContentPosition={{ startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 }}
            // Scrolling down drags the keyboard away (iMessage); the avoider above follows it frame by frame.
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            getItemType={(i) => (i.kind === 'msg' ? (i.m.bot ? 'bot' : 'msg') : i.kind)}
            keyExtractor={(i, n) => (i.kind === 'msg' ? `m${i.m.id}` : i.kind === 'pending' ? i.p.key : `d${n}`)}
            contentContainerStyle={{ padding: t.space.l, paddingBottom: t.space.l }}
            ListHeaderComponent={
              <>
                {q.isPending && <ChatSkeleton />}
                {q.isError && !room && (
                  <EmptyState
                    icon="error"
                    title={s.loadError}
                    text={errorMessage(q.error)}
                    action={app.common.retry}
                    onAction={() => void q.refetch()}
                  />
                )}
                {room && messages.length === 0 && shown.length === 0 && (
                  <EmptyState icon="forums" title={s.emptyTitle} text={s.emptyText} />
                )}
                {room && more && messages.length >= PAGE && (
                  <Button
                    small
                    variant="plain"
                    title={s.loadOlder}
                    loading={loadingOlder}
                    onPress={() => void older()}
                  />
                )}
              </>
            }
            renderItem={({ item }) =>
              item.kind === 'day' ? (
                <View style={st.dayWrap}>
                  <Text variant="footnote" weight="700" color="ink2" accessibilityRole="header" style={st.day}>
                    {item.label}
                  </Text>
                </View>
              ) : item.kind === 'pending' ? (
                <PendingRow
                  wait={wait}
                  p={item.p}
                  name={user?.name ?? s.you}
                  onRetry={wait > 0 ? undefined : () => void deliver(item.p)}
                  onRemove={() => setPending((xs) => xs.filter((x) => x.key !== item.p.key))}
                />
              ) : (
                <Message
                  m={item.m}
                  cont={item.cont}
                  mine={!!user && item.m.user?.id === user.id}
                  onLongPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setMenu(item.m);
                  }}
                />
              )
            }
          />
        )}

        {loggedIn && room && (
          <>
            <Text variant="caption" color="ink3" align="center" style={st.note}>
              {room.canPost ? s.public : s.readOnly}
            </Text>
            {room.canPost && <ChatComposer wait={wait} onSend={send} />}
          </>
        )}
      </KeyboardAvoidingView>

      <ActionSheet visible={!!menu} actions={actions} cancel={s.cancel} onClose={() => setMenu(undefined)} />
      <ChatReportSheet id={reporting} onClose={() => setReporting(undefined)} />
      <ChatUsersSheet visible={usersOpen} users={users} onClose={() => setUsersOpen(false)} />
    </View>
  );
}

const Message = memo(function Message({
  m,
  cont,
  mine,
  onLongPress,
}: {
  m: ChatMessage;
  cont: boolean;
  mine: boolean;
  onLongPress: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const filters = useContentFilters();
  const blocks = useMemo(() => parseContent(m.html), [m.html]);
  const plain = useMemo(() => toPlainText(blocks), [blocks]);
  const [reveal, setReveal] = useState(false);
  const hidden =
    mine || !m.user
      ? undefined
      : filters.isBlocked(m.user.id)
        ? s.blocked
        : filters.matchesKeyword(plain)
          ? s.filtered
          : undefined;

  if (m.bot)
    return (
      <Text variant="footnote" color="ink3" align="center" style={st.bot}>
        {plain}
      </Text>
    );
  if (hidden && !reveal)
    return (
      <View style={[st.collapsed, st.gap]}>
        <Text variant="footnote" color="ink2" style={st.flex}>
          {hidden}
        </Text>
        <Button small variant="plain" title={s.show} onPress={() => setReveal(true)} />
      </View>
    );

  const name = mine ? s.you : (m.user?.name ?? '');
  const likes = m.likes.length;
  const label = [`${name}, ${ago(m.date)}`, plain, likes ? s.likes(likes) : '', m.liked ? s.liked : '']
    .filter(Boolean)
    .join('. ');
  return (
    <Pressable
      onLongPress={onLongPress}
      accessible
      accessibilityLabel={label}
      accessibilityHint={s.actionsHint}
      accessibilityActions={[{ name: 'longpress', label: s.actionsHint }]}
      onAccessibilityAction={onLongPress}
      style={[st.row, cont ? st.contGap : st.gap]}
    >
      <View style={st.avatarSlot}>{!cont && <Avatar name={m.user?.name ?? '?'} size={t.size.avatarSm} />}</View>
      <View style={st.flex}>
        {!cont && (
          <View style={st.meta}>
            <Text variant="subhead" weight="700" color={mine ? 'ink' : 'link'} numberOfLines={1} style={st.shrink}>
              {name}
            </Text>
            <Text variant="footnote" color="ink3" tabular>
              {ago(m.date)}
            </Text>
          </View>
        )}
        <View style={[st.bubble, mine && st.mine]}>
          <PostErrorBoundary
            fallback={
              <Text variant="subhead" color="ink2">
                {s.broken}
              </Text>
            }
          >
            <PostContent blocks={blocks} />
          </PostErrorBoundary>
        </View>
        {(likes > 0 || m.liked) && (
          <Text variant="footnote" color="ink2" style={st.likes}>
            {likes > 0 ? s.likes(likes) : s.liked}
          </Text>
        )}
      </View>
    </Pressable>
  );
});

/** Your message before the site has it: dimmed while sending, with retry or remove when it fails. */
function PendingRow({
  p,
  wait,
  name,
  onRetry,
  onRemove,
}: {
  wait: number;
  p: Pending;
  name: string;
  onRetry?: () => void;
  onRemove: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const status =
    p.status === 'sending' && wait > 0
      ? s.sendsIn(wait)
      : p.status === 'sending' || p.status === 'sent'
        ? s.sending
        : (p.error ?? s.notSent);
  const bad = p.status === 'failed' || p.status === 'unknown';
  return (
    <Animated.View entering={fadeIn} style={[st.row, st.gap]}>
      <View style={st.avatarSlot}>
        <Avatar name={name} size={t.size.avatarSm} />
      </View>
      <View style={st.flex}>
        <View
          style={[st.bubble, st.mine, p.status === 'sending' && st.sending]}
          accessible
          accessibilityLabel={`${s.you}: ${p.text}. ${status}`}
        >
          <Text variant="body" selectable>
            {p.text}
          </Text>
        </View>
        <Text
          variant="footnote"
          color={bad ? 'ink2' : 'ink3'}
          accessibilityLiveRegion="polite"
          importantForAccessibility="no"
        >
          {status}
        </Text>
        {bad && (
          <View style={st.pendingActions}>
            {p.status === 'failed' && onRetry && <Button small variant="plain" title={s.retry} onPress={onRetry} />}
            <Button small variant="plain" title={s.remove} onPress={onRemove} />
          </View>
        )}
      </View>
    </Animated.View>
  );
}

function ChatSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[70, 55, 80].map((w) => (
        <View key={w} style={st.row}>
          <Skeleton width={32} height={32} radius={16} />
          <Skeleton width={`${w}%`} height={56} radius={18} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  gap: { marginTop: t.space.m },
  contGap: { marginTop: t.space.xxs },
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
  dayWrap: { alignItems: 'center', marginTop: t.space.l, marginBottom: t.space.xs },
  day: {
    backgroundColor: t.colors.fill,
    borderRadius: t.radius.chip,
    paddingHorizontal: t.space.m,
    paddingVertical: t.space.xxs,
    overflow: 'hidden',
  },
  bot: { marginTop: t.space.m },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.s },
  avatarSlot: { width: t.size.avatarSm },
  meta: { flexDirection: 'row', alignItems: 'baseline', gap: t.space.s, marginBottom: t.space.xxs },
  bubble: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.m,
    ...t.elevation.card,
  },
  mine: { backgroundColor: t.colors.container },
  likes: { marginTop: t.space.xxs, marginLeft: t.space.s },
  collapsed: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.input,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.xs,
  },
  note: { paddingHorizontal: t.space.l, paddingVertical: t.space.xs, backgroundColor: t.colors.surface },
  sending: { opacity: 0.6 },
  pendingActions: { flexDirection: 'row', gap: t.space.xs },
  skel: { gap: t.space.l },
}));
