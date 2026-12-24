import type { Alert, ConversationSummary } from 'scubatalk-sdk';
import { matchAlerts } from '../alerts';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));
jest.mock('@/sdk/client', () => ({ db: {} }));
jest.mock('@/sdk/session', () => ({}));
jest.mock('@/sdk/query', () => ({ queryClient: {} }));
jest.mock('@/features/safety/filters', () => ({}));
jest.mock('@/features/push/unread', () => ({}));

const alert = (id: number, userId: number, title: string) =>
  ({
    id,
    unread: true,
    user: { id: userId, name: `member${userId}` },
    html: `<a class="username">member${userId}</a> reacted to your message in the direct message <a href="/x/" class="fauxBlockLink-blockLink">${title}</a> with Like.`,
  }) as unknown as Alert;
const row = (id: number, title: string, unread: boolean, ...members: number[]) =>
  ({ id, title, unread, participants: members.map((m) => ({ id: m })) }) as unknown as ConversationSummary;

test('a reaction makes its conversation unread, once however many there are', () => {
  const r = matchAlerts(
    [alert(1, 5, 'Fins &amp; masks'), alert(2, 5, 'Fins &amp; masks')],
    [row(10, 'Fins & masks', false, 1, 5)],
  );
  expect([...r.byId.keys()]).toEqual([10]);
  expect(r.extra).toBe(1);
});

test('a conversation with new messages too is counted once', () => {
  expect(matchAlerts([alert(1, 5, 'Trip')], [row(10, 'Trip', true, 1, 5)]).extra).toBe(0);
});

test('same title: the one the member is in; a group that lists only some members still matches', () => {
  const rows = [row(10, 'Hi', false, 1, 7), row(11, 'Hi', false, 1, 5), row(12, 'Group', false, 1, 7)];
  expect([...matchAlerts([alert(1, 5, 'Hi'), alert(2, 9, 'Group')], rows).byId.keys()]).toEqual([11, 12]);
});

test('a conversation further down the list still counts', () => {
  const r = matchAlerts([alert(1, 5, 'Old trip')], [row(10, 'Other', false, 5)]);
  expect(r.byId.size).toBe(0);
  expect(r.extra).toBe(1);
});
