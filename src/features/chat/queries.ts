import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { ChatMessage, ChatRoom, ChatUpdate } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';

const KEY = ['chat'] as const;

/**
 * The chat room page (latest messages). Members only: guests get AUTH_REQUIRED, so it never runs for
 * them. Kept in memory only. The Forums home row and the chat screen share it.
 */
export function useChatRoom(loggedIn: boolean, staleTime = 10 * 60_000) {
  const enabled = useIsFocused() && loggedIn;
  return useQuery({ queryKey: KEY, queryFn: ({ signal }) => db.chat.room({ signal }), enabled, staleTime });
}

/**
 * Room with an update applied: new messages appended (by id, no duplicates), edits, removals and other
 * members' likes applied (your own `liked` stays as your last toggle left it), and the user list replaced
 * when the update carries one.
 */
export function mergeUpdate(
  room: ChatRoom,
  u: Pick<ChatUpdate, 'messages' | 'lastId' | 'edited' | 'deleted' | 'likes' | 'users'>,
): ChatRoom {
  const edits = new Map(u.edited.map((e) => [e.id, e.html]));
  const likes = new Map(u.likes?.map((l) => [l.id, l.users]));
  const gone = new Set(u.deleted);
  const have = new Set(room.messages.map((m) => m.id));
  const messages = [...room.messages, ...u.messages.filter((m) => !have.has(m.id))]
    .filter((m) => !gone.has(m.id))
    .map((m) => (edits.has(m.id) ? { ...m, html: edits.get(m.id)! } : m))
    .map((m) => (likes.has(m.id) ? { ...m, likes: likes.get(m.id)! } : m))
    .sort((a, b) => a.id - b.id);
  // The user list comes only when it changed: otherwise keep the one we have.
  return { ...room, messages, lastId: Math.max(room.lastId, u.lastId), users: u.users ?? room.users };
}

const patch = (fn: (room: ChatRoom) => ChatRoom) =>
  queryClient.setQueryData<ChatRoom>(KEY, (room) => (room ? fn(room) : room));

/**
 * Wait before the next poll. A quiet room slows down: 10 s while messages come in, 30 s once polls come
 * back empty (at once when the site says nobody is chatting, as its own page does), 60 s after a while.
 */
export function nextDelay(emptyPolls: number, active: boolean) {
  if (emptyPolls === 0 || (active && emptyPolls < 3)) return 10_000;
  return emptyPolls < 6 ? 30_000 : 60_000;
}

/**
 * Polls for new messages while the chat screen is focused and the app in the foreground, one request at
 * a time (chained timers, low priority). `kick()` resets to the fast pace (after you send).
 */
export function useChatPoll(enabled: boolean) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  const empty = useRef(0);
  const kicked = useRef(false);
  const [epoch, setEpoch] = useState(0);
  const on = enabled && focused && foreground;

  useEffect(() => {
    if (!on) return;
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const ctl = new AbortController();
    const tick = async () => {
      const room = queryClient.getQueryData<ChatRoom>(KEY);
      let active = false;
      if (room) {
        try {
          const u = await db.chat.since(room.lastId, { priority: 'low', signal: ctl.signal });
          active = u.active;
          empty.current = u.messages.length ? 0 : empty.current + 1;
          patch((r) => mergeUpdate(r, u));
        } catch {
          empty.current += 1; // offline or the site is busy: back off like a quiet room
        }
      }
      if (!stop) timer = setTimeout(tick, nextDelay(empty.current, active));
    };
    // Opening the screen catches up at once (the room may be minutes old); after a send, the reply did that.
    timer = setTimeout(tick, kicked.current ? nextDelay(0, true) : 0);
    kicked.current = false;
    return () => {
      stop = true;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [on, epoch]);

  return {
    kick: () => {
      empty.current = 0;
      kicked.current = true;
      setEpoch((n) => n + 1);
    },
  };
}

/** Send a public message (HTML). Merges the reply (your message and anything else new) into the room. */
export async function sendChat(html: string) {
  const u = await db.chat.send(html);
  patch((r) => mergeUpdate(r, u));
}

/** Like or unlike; the room shows the message as the site re-rendered it. */
export async function likeChat(id: number) {
  const m = await db.chat.like(id);
  if (m) patch((r) => ({ ...r, messages: r.messages.map((x) => (x.id === id ? { ...x, ...m } : x)) }));
}

export const reportChat = (id: number, reason: string) => db.chat.report(id, reason);

/** The newest message written by a member (system lines like "X left the room" don't count). */
export const lastMessage = (room: ChatRoom | undefined): ChatMessage | undefined =>
  room?.messages.findLast((m) => !m.bot);

/** Older messages before the first one shown (the site's "load more"). Returns whether there are more. */
export async function loadOlder(beforeId: number) {
  const { messages, hasMore } = await db.chat.older(beforeId);
  patch((r) => ({ ...r, messages: mergeUpdate(r, { messages, lastId: 0, edited: [], deleted: [] }).messages }));
  return hasMore && messages.length > 0;
}

/** A message you sent, shown at the end until the site echoes it. */
export type Pending = {
  key: string;
  text: string;
  html: string;
  /** Highest message id when it was sent: the real one is newer. */
  after: number;
  status: 'sending' | 'sent' | 'failed' | 'unknown';
  error?: string;
};

/** Pending messages still to show: a sent (or maybe-sent) one goes once a newer message of yours is in; one each, oldest first. */
export function unsettled(pending: Pending[], messages: ChatMessage[], me: number | undefined): Pending[] {
  const claimed = new Set<number>();
  return pending.filter((p) => {
    if (p.status === 'sending' || p.status === 'failed') return true;
    const hit = messages.find((m) => !!me && m.user?.id === me && m.id > p.after && !claimed.has(m.id));
    if (hit) claimed.add(hit.id);
    return !hit;
  });
}

/**
 * Who's in the room, most recently active first. Read-only: the app never joins or leaves (leaving posts a
 * public "has left the room" line). You appear here for about 30 minutes after you post.
 */
export const roomUsers = (room: ChatRoom | undefined) =>
  (room?.users ?? [])
    .filter((u) => u.activity !== 'inactive')
    .sort(
      (a, b) =>
        Number(a.activity === 'idle') - Number(b.activity === 'idle') || (b.lastActive ?? 0) - (a.lastActive ?? 0),
    );
