import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, RefreshControl, StyleSheet, View } from 'react-native';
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
import { type PhotoSet, photosHtml, usePhotos } from '@/features/composer/photos';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s as app } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Button, EmptyState, IconButton, Skeleton, supporterBadge, Text } from '@/ui';
import { ConversationMenu } from './ConversationMenu';
import { InlineComposer, useDmDraft } from './InlineComposer';
import { type Pending, unsettled } from './pending';
import { dmReplyFormKey, loadDmReplyForm, sendMessage, useConversation } from './queries';
import { sMessages as s } from './strings';

type Item = { kind: 'day'; label: string } | { kind: 'msg'; m: ConversationMessage } | { kind: 'pending'; p: Pending };

/**
 * One conversation: chat bubbles between two people, post cards for groups, and a chat bar to reply.
 * A sent message shows at once at the end (sending, then sent, or failed with retry) and gives way to
 * the real one when the refreshed pages bring it in.
 */
export function ConversationScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string; n?: string; title?: string }>();
  const id = idParam(params.id);
  const { loggedIn, checking, user } = useSession();
  const q = useConversation(id, loggedIn);
  const pull = usePullRefresh(q.refetch, ['conversation', id]);
  const [menuOpen, setMenuOpen] = useState(false);
  const first = q.data?.pages[0];
  const messages = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);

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
  const [wait, setWait] = useState(0);
  const [text, setText] = useDmDraft(id);
  const [sendError, setSendError] = useState<string>();
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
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
  const toEnd = () => list.current?.scrollToEnd({ animated: true });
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
    requestAnimationFrame(toEnd);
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
        ) : (
          <FlashList
            ref={list}
            data={items}
            extraData={wait}
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            getItemType={(i) => (i.kind === 'msg' ? (group ? 'card' : 'bubble') : i.kind)}
            keyExtractor={(i, n) => (i.kind === 'msg' ? `m${i.m.id}` : i.kind === 'pending' ? i.p.key : `d${n}`)}
            contentContainerStyle={{ padding: t.space.l, paddingBottom: t.space.xxl }}
            refreshControl={
              keyboardOpen ? undefined : (
                <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
              )
            }
            onEndReached={() => {
              if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
            }}
            ListHeaderComponent={
              <>
                {q.isPending && <BubblesSkeleton />}
                {q.isError && !q.data && (
                  <EmptyState
                    icon="error"
                    title={s.loadConversationError}
                    text={errorMessage(q.error)}
                    action={app.common.retry}
                    onAction={() => void q.refetch()}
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
                <PendingBubble p={item.p} onRemove={() => setPending((xs) => xs.filter((x) => x.key !== item.p.key))} />
              ) : (
                <Message m={item.m} mine={item.m.author.id === user?.id} group={group} />
              )
            }
          />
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
function PendingBubble({ p, onRemove }: { p: Pending; onRemove: () => void }) {
  const st = useStyles();
  const status = p.status === 'sending' ? s.sending : p.status === 'sent' ? s.sent : s.maybeSent;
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

  if (group)
    return (
      <View style={[st.card, st.gap]}>
        <View style={st.cardHead} accessible accessibilityLabel={`${name}, ${ago(m.date)}`}>
          <Avatar
            name={m.author.name}
            url={m.author.avatarUrl}
            size={t.size.avatarMd}
            supporter={!!supporterBadge(m.author.badges)}
          />
          <Text variant="headline" color="link" numberOfLines={1} style={st.flex}>
            {name}
          </Text>
          <Text variant="footnote" color="ink3" tabular>
            {ago(m.date)}
          </Text>
        </View>
        {content}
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
        <Avatar
          name={m.author.name}
          url={m.author.avatarUrl}
          size={t.size.avatarSm}
          supporter={!!supporterBadge(m.author.badges)}
        />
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
        <Text variant="footnote" color="ink3" tabular accessibilityLabel={`${name}, ${ago(m.date)}`}>
          {ago(m.date)}
        </Text>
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
