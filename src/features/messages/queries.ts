import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import type { ConversationMessage } from 'scubatalk-sdk';
import { SEND_TIMEOUT } from '@/lib/useSendWait';
import { conversationSeen, onPushArrived, setOpenConversation } from '@/features/push/unread';
import { db } from '@/sdk/client';
import { markReadInCache } from '@/sdk/hooks';
import { queryClient } from '@/sdk/query';
import { readMessageAlerts } from './alerts';
import { type ConversationPages, mergePages } from './pages';

export type MessageFilter = 'all' | 'unread' | 'starred';

/** Direct-message list for one filter, paged as the list scrolls. Only while focused and logged in. */
export function useConversations(filter: MessageFilter, loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: ['conversations', filter],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      db.messages.list({ page: pageParam, unread: filter === 'unread', starred: filter === 'starred', signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}

/** Fewer messages than this may not fill the screen. */
export const FEW = 10;

const conversationKey = (id: number) => ['conversation', id];

/**
 * One conversation, in the site's order. Opens at the newest page and loads earlier ones as the reader scrolls up
 * (later ones too, when it was opened at an older message).
 */
export function useConversation(id: number, loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn && id > 0;
  return useInfiniteQuery({
    queryKey: conversationKey(id),
    enabled,
    // 0: the last page, whatever its number.
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const page = pageParam
        ? await db.messages.get(id, { page: pageParam, signal })
        : await db.messages.latest(id, { signal });
      // Opening a conversation reads it on the site; mirror that in the cached lists.
      markReadInCache(id, ['conversations']);
      void conversationSeen(page, true);
      void readMessageAlerts(page).catch(() => {});
      return page;
    },
    getPreviousPageParam: (first) => (first.page > 1 ? first.page - 1 : undefined),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    // `useLiveConversation` keeps it current with one small read instead of reloading every page.
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Forget a conversation left at an older message, so that it opens at the newest one. */
export function dropOlderPages(id: number) {
  const last = queryClient.getQueryData<ConversationPages>(conversationKey(id))?.pages.at(-1);
  if (last && last.page < last.totalPages) queryClient.removeQueries({ queryKey: conversationKey(id) });
}

/** Go from an older part of a conversation straight to its newest page, without the ones between. */
export async function skipToNewest(id: number) {
  const newest = await db.messages.latest(id);
  const before =
    newest.page > 1 && newest.items.length < FEW ? await db.messages.get(id, { page: newest.page - 1 }) : undefined;
  queryClient.setQueryData<ConversationPages>(
    conversationKey(id),
    mergePages(undefined, before ? [before, newest] : [newest]),
  );
}

/** Loads the newest messages into an open conversation, leaving the pages already read as they are. */
export async function refreshConversation(id: number, signal?: AbortSignal) {
  const key = conversationKey(id);
  const newest = await db.messages.latest(id, { signal, priority: 'low' });
  const last = queryClient.getQueryData<ConversationPages>(key)?.pages.at(-1);
  // A new page started: the one before it may have filled up since it was loaded.
  const before =
    last && newest.page === last.page + 1
      ? [await db.messages.get(id, { page: last.page, signal, priority: 'low' })]
      : [];
  queryClient.setQueryData<ConversationPages>(key, (d) => (d ? mergePages(d, [...before, newest]) : d));
  markReadInCache(id, ['conversations']);
  void conversationSeen(newest);
  void readMessageAlerts(newest).catch(() => {});
}

/** Same pace as an open thread. */
const POLL_MS = 20_000;

/**
 * New messages in an open conversation: when it opens or the app comes back, when a notification arrives, and every
 * 20 seconds while it's on screen.
 */
export function useLiveConversation(id: number, ready: boolean, title: string | undefined) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  const on = ready && focused && foreground;
  useEffect(() => {
    if (!on) return;
    const ctl = new AbortController();
    let busy = false;
    let again = false;
    const tick = async () => {
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      // A missed check doesn't matter: the next one gets everything.
      await refreshConversation(id, ctl.signal).catch(() => {});
      busy = false;
      if (again && !ctl.signal.aborted) {
        again = false;
        void tick();
      }
    };
    // Just loaded: nothing to catch up on.
    const age = Date.now() - (queryClient.getQueryState(conversationKey(id))?.dataUpdatedAt ?? 0);
    if (age > 5000) void tick();
    const timer = setInterval(() => void tick(), POLL_MS);
    const stopPush = onPushArrived(() => void tick());
    return () => {
      ctl.abort();
      clearInterval(timer);
      stopPush();
    };
  }, [on, id]);
  useEffect(() => {
    if (!on) return;
    setOpenConversation(title);
    return () => setOpenConversation(undefined);
  }, [on, title]);
}

/** The conversation a message is in (alerts and search results name only the message), ready to show at that message. */
export function useFindMessage(messageId: number, loggedIn: boolean) {
  return useQuery({
    queryKey: ['message', messageId],
    enabled: loggedIn && messageId > 0,
    queryFn: async ({ signal }) => {
      const page = await db.messages.find(messageId, { signal });
      const key = conversationKey(page.id);
      const loaded = queryClient.getQueryData<ConversationPages>(key)?.pages;
      if (!loaded?.some((p) => p.items.some((m) => m.id === messageId)))
        queryClient.setQueryData(key, mergePages(undefined, [page]));
      return page.id;
    },
  });
}

/** Add, change or (the same reaction again) remove your reaction. Shows at once and goes back if it fails. */
export async function reactToMessage(m: ConversationMessage, reactionId: number) {
  const mine = m.myReactionId;
  patchMessage(m.id, { myReactionId: mine === reactionId ? undefined : reactionId });
  try {
    const r = await db.messages.react(m.id, reactionId);
    patchMessage(m.id, { myReactionId: r.reactionId ?? undefined });
  } catch (e) {
    patchMessage(m.id, { myReactionId: mine });
    throw e;
  }
}

function patchMessage(id: number, patch: Partial<ConversationMessage>) {
  queryClient.setQueriesData<ConversationPages>({ queryKey: ['conversation'] }, (d) =>
    d?.pages.some((p) => p.items.some((m) => m.id === id))
      ? {
          ...d,
          pages: d.pages.map((p) => ({ ...p, items: p.items.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
        }
      : d,
  );
}

/** A conversation's reply form (for photos), loaded on the first photo and kept until a send uses it. */
export const dmReplyFormKey = (id: number) => ['dmReplyForm', id];
export const loadDmReplyForm = (id: number) =>
  queryClient.fetchQuery({
    queryKey: dmReplyFormKey(id),
    queryFn: ({ signal }) => db.messages.replyForm(id, { signal }),
    staleTime: 10 * 60_000,
  });

/** Reply in a conversation (HTML). Refreshes the conversation and the list either way: a failed or unknown send may still have landed. */
export async function sendMessage(id: number, html: string, attachmentHash?: string) {
  try {
    await db.messages.reply(id, html, { attachmentHash, timeout: SEND_TIMEOUT });
  } finally {
    void refreshConversation(id).catch(() => {});
    void queryClient.invalidateQueries({ queryKey: ['conversations'] });
  }
}
