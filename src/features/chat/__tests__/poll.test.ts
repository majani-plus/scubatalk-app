import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { type ChatRoom, parseChatUpdate } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { useChatPoll } from '../queries';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const row = (id: number) =>
  `<li class="siropuChatMessageRow" data-id="${id}"><div class="siropuChatMessageContentLeft"><a class="username" data-user-id="7" data-username="ann" href="/community/members/7/">ann</a></div><span class="siropuChatMessageText"><div class="bbWrapper">hi ${id}</div></span><time data-timestamp="${1_800_000_000 + id}"></time></li>`;
// Real reply shapes: PHP sends empty maps as [].
const quiet = { active: false, rooms: [], lastId: [], actions: [], updateUsers: false };
const news = (id: number) => ({
  ...quiet,
  rooms: { 1: { messages: row(id), users: [], userCount: 0 } },
  lastId: { 1: id },
});

// Build 12: new messages seemed never to arrive. The poll worked, but a quiet room backed off to 60 s.
test('a focused chat polls through empty replies, never slower than the site page (30 s)', async () => {
  jest.useFakeTimers();
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  const room: ChatRoom = { id: 1, name: 'r', messages: [], users: [], canPost: true, lastId: 100 };
  queryClient.setQueryData(['chat'], room);
  const replies = [...Array<object>(12).fill(quiet), news(101)];
  const at: number[] = [];
  const since = jest.spyOn(db.chat, 'since').mockImplementation(async (lastId) => {
    at.push(Date.now());
    return parseChatUpdate((replies.shift() ?? quiet) as never, 1, lastId);
  });
  await renderHook(() => useChatPoll(true));
  for (let i = 0; i < 600 && !queryClient.getQueryData<ChatRoom>(['chat'])!.messages.length; i++)
    await act(() => jest.advanceTimersByTimeAsync(1000));

  const after = queryClient.getQueryData<ChatRoom>(['chat'])!;
  expect(after.messages.map((m) => m.id)).toEqual([101]);
  expect(after.lastId).toBe(101);
  // One request at a time, each for what's newer than the last id seen.
  expect(since.mock.calls.map((c) => c[0])).toEqual(Array(13).fill(100));
  const gaps = at.slice(1).map((t, i) => t - at[i]);
  expect(Math.max(...gaps)).toBeLessThanOrEqual(30_000);
  expect(gaps.slice(0, 3)).toEqual([5_000, 5_000, 30_000]);
  since.mockRestore();
  jest.useRealTimers();
});
