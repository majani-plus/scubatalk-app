import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { type ChatRoom, ScubaTalk } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { useChatPoll } from '../queries';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const row = (id: number) =>
  `<li class="siropuChatMessageRow" data-id="${id}"><div class="siropuChatMessageContentLeft"><a class="username" data-user-id="7" data-username="ann" href="/community/members/7/">ann</a></div><span class="siropuChatMessageText"><div class="bbWrapper">hi ${id}</div></span><time data-timestamp="${1_800_000_000 + id}"></time></li>`;

/**
 * The real SDK call (queue, deadline, retries) against a fake site. A message is "posted on the website" at
 * `postAt`. `stallMs`: the first poll after the post, and any other started within that long of it, stall
 * until given up on, like a dead connection after the phone switched apps.
 */
function site({ postAt, stallMs = 0, busy = 0 }: { postAt: number; stallMs?: number; busy?: number }) {
  let n = 0;
  const at: number[] = [];
  let stallFrom: number | undefined;
  let inFlight = 0;
  let maxInFlight = 0;
  const fake = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (!url.includes('/chat/update'))
      return new Response('<html data-csrf="t" data-logged-in="true"></html>', {
        headers: { 'content-type': 'text/html' },
      });
    n += 1;
    at.push(Date.now());
    // The site busy: `busy` replies of 429 asking for a minute.
    if (n <= busy) return new Response('', { status: 429, headers: { 'retry-after': '60' } });
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    try {
      if (Date.now() >= postAt) stallFrom ??= Date.now();
      if (stallFrom !== undefined && Date.now() < stallFrom + stallMs)
        await new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)));
      // Real reply shapes: PHP sends empty maps as [] (an empty poll has `lastId: []`). `active` turns false
      // about 30 minutes after the last message (seen live, 2026-12-14).
      const posted = Date.now() >= postAt;
      const body = posted
        ? { active: true, rooms: { 1: { messages: row(101), users: [], userCount: 0 } }, lastId: { 1: 101 } }
        : { active: false, rooms: [], lastId: [], actions: [], updateUsers: false };
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    } finally {
      inFlight -= 1;
    }
  }) as typeof fetch;
  const sdk = new ScubaTalk({ cookieMode: 'jar', fetch: fake, minIntervalMs: 100 });
  return { sdk, at, polls: () => n, maxInFlight: () => maxInFlight };
}

/** Seconds from the website post until the open chat screen has the message. */
async function delayToShow(s: ReturnType<typeof site>, postAt: number) {
  const since = jest.spyOn(db.chat, 'since').mockImplementation((id, o) => s.sdk.chat.since(id, o));
  const room: ChatRoom = { id: 1, name: 'r', messages: [], users: [], canPost: true, lastId: 100 };
  queryClient.setQueryData(['chat'], room);
  const hook = await renderHook(() => useChatPoll(true));
  while (!queryClient.getQueryData<ChatRoom>(['chat'])!.messages.length && Date.now() < postAt + 300_000)
    await act(() => jest.advanceTimersByTimeAsync(250));
  hook.unmount();
  since.mockRestore();
  return (Date.now() - postAt) / 1000;
}

beforeEach(() => {
  jest.useFakeTimers({ now: 0 });
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
});
afterEach(() => jest.useRealTimers());

// Build 13: a message posted on the website took about a minute to show in the open chat.
test('a message posted on the website shows within 5 s while the chat is open', async () => {
  // A quiet room (the site says `active: false`), then a post just after a poll. Build 13 polled every
  // 30 s by then: 29.75 s here.
  const postAt = 100_500;
  const s = site({ postAt });
  expect(await delayToShow(s, postAt)).toBeLessThanOrEqual(5.25);
  expect(s.maxInFlight()).toBe(1); // one request at a time
  expect(s.polls()).toBeLessThanOrEqual(Math.ceil(postAt / 5_000) + 2); // and no faster than every 5 s
});

test('a stalled poll costs seconds, not a minute', async () => {
  const postAt = 100_500;
  // Build 13: its next 30 s poll stalled to the SDK's 15 s attempt limit before the retry got it: 45 s
  // here (a minute when the retry stalled too). Now: up to 5 s to the next poll, 8 s, then 5 s.
  const s = site({ postAt, stallMs: 10_000 });
  expect(await delayToShow(s, postAt)).toBeLessThanOrEqual(18.25);
});

test('when the site says it is busy, the poll waits as long as it asks', async () => {
  const s = site({ postAt: 90_000, busy: 1 });
  await delayToShow(s, 90_000);
  expect(s.at[1] - s.at[0]).toBeGreaterThanOrEqual(60_000);
});
