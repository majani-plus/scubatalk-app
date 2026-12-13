import type { ChatMessage, ChatRoom } from 'scubatalk-client';
import { lastMessage, mergeUpdate, nextDelay, type Pending, roomUsers, unsettled } from '../queries';
import { when } from '../strings';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const msg = (id: number, html = `m${id}`, bot = false): ChatMessage => ({
  id,
  html,
  date: 1_000_000 + id,
  bot,
  canLike: true,
  liked: false,
  likes: [],
  canReport: true,
  ...(!bot && { user: { id: 1, name: 'a', url: '' } }),
});
const room = (ids: number[]): ChatRoom => ({
  id: 1,
  name: 'r',
  messages: ids.map((i) => msg(i)),
  users: [],
  canPost: true,
  lastId: Math.max(0, ...ids),
});

test('updates append new messages once, apply edits and removals, keep the highest last id', () => {
  const r = mergeUpdate(room([1, 2, 3]), {
    messages: [msg(3), msg(4)],
    lastId: 4,
    edited: [{ id: 2, html: 'edited' }],
    deleted: [1],
  });
  expect(r.messages.map((m) => m.id)).toEqual([2, 3, 4]);
  expect(r.messages[0].html).toBe('edited');
  expect(r.lastId).toBe(4);
  // An empty poll (or older messages, lastId 0) never moves the last id back.
  expect(mergeUpdate(r, { messages: [msg(0.5)], lastId: 0, edited: [], deleted: [] }).lastId).toBe(4);
  // Others' likes arrive in polls: who likes it changes, your own `liked` doesn't.
  const ann = { id: 7, name: 'Ann', url: '' };
  const liked = mergeUpdate(r, { messages: [], lastId: 4, edited: [], deleted: [], likes: [{ id: 3, users: [ann] }] });
  expect(liked.messages.find((m) => m.id === 3)).toMatchObject({ likes: [ann], liked: false });
});

test('the user list is replaced only when an update carries one; active members sort first', () => {
  const ann = { id: 7, name: 'Ann', url: '', activity: 'idle' as const, lastActive: 50 };
  const bob = { id: 8, name: 'Bob', url: '', activity: 'active' as const, lastActive: 10 };
  const cat = { id: 9, name: 'Cat', url: '', activity: 'active' as const, lastActive: 40 };
  const r = mergeUpdate(room([1]), { messages: [], lastId: 1, edited: [], deleted: [], users: [ann, bob, cat] });
  expect(r.users).toEqual([ann, bob, cat]);
  expect(mergeUpdate(r, { messages: [], lastId: 1, edited: [], deleted: [] }).users).toEqual([ann, bob, cat]);
  expect(mergeUpdate(r, { messages: [], lastId: 1, edited: [], deleted: [], users: [] }).users).toEqual([]);
  expect(roomUsers(r).map((u) => u.name)).toEqual(['Cat', 'Bob', 'Ann']);
  expect(roomUsers(undefined)).toEqual([]);
  // The room page lists inactive members; polls don't. Leave them out so the count doesn't jump.
  const gone = { id: 10, name: 'Dan', url: '', activity: 'inactive' as const };
  expect(roomUsers({ ...r, users: [gone, bob] }).map((u) => u.name)).toEqual(['Bob']);
});

test('polling slows down in a quiet room and speeds up when messages arrive', () => {
  expect(nextDelay(0, false)).toBe(10_000);
  expect(nextDelay(1, true)).toBe(10_000);
  expect(nextDelay(1, false)).toBe(30_000);
  expect(nextDelay(3, true)).toBe(30_000);
  expect(nextDelay(6, false)).toBe(60_000);
  expect(nextDelay(50, true)).toBe(60_000);
});

test('the Forums row names the last member message, in words', () => {
  const r = room([1, 2]);
  r.messages.push(msg(3, 'X has left the room', true));
  expect(lastMessage(r)?.id).toBe(2);
  expect(lastMessage(undefined)).toBeUndefined();
  const now = 2_000_000_000_000;
  expect(when(now / 1000 - 6 * 86400, now)).toBe('6 days ago');
  expect(when(now / 1000 - 3600, now)).toBe('1 hour ago');
  expect(when(now / 1000 - 5, now)).toBe('just now');
  expect(when(now / 1000 - 30 * 86400, now)).toMatch(/^on /);
});

test('a sent message gives way to its echo; failed ones stay', () => {
  const p = (key: string, status: Pending['status']): Pending => ({ key, text: key, html: key, after: 3, status });
  const mine = { ...msg(4), user: { id: 9, name: 'me', url: '' } };
  const list = [p('a', 'sent'), p('b', 'sent'), p('c', 'failed'), p('d', 'sending')];
  expect(unsettled(list, [msg(2), mine], 9).map((x) => x.key)).toEqual(['b', 'c', 'd']);
  expect(unsettled(list, [mine], 1).map((x) => x.key)).toEqual(['a', 'b', 'c', 'd']);
});
