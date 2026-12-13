import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { firstPageOnly } from '@/lib/usePullRefresh';
import { clearUnread } from '../hooks';
import { fitCache } from '../query';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const query = (key: string, at: number, size: number) =>
  ({ queryKey: [key], queryHash: key, state: { dataUpdatedAt: at, data: 'x'.repeat(size) } }) as never;

test('the persisted cache keeps the newest queries that fit', () => {
  const client = {
    timestamp: 1,
    buster: 'b',
    clientState: { mutations: [], queries: [query('old', 1, 400), query('new', 3, 400), query('mid', 2, 400)] },
  } as unknown as PersistedClient;
  const all = JSON.parse(fitCache(client, 10_000));
  expect(all).toMatchObject({ timestamp: 1, buster: 'b', clientState: { mutations: [] } });
  expect(all.clientState.queries.map((q: { queryHash: string }) => q.queryHash)).toEqual(['new', 'mid', 'old']);

  const out = fitCache(client, 1200);
  expect(out.length).toBeLessThanOrEqual(1200);
  expect(JSON.parse(out).clientState.queries.map((q: { queryHash: string }) => q.queryHash)).toEqual(['new', 'mid']);
});

test('clearUnread clears one item in lists and infinite pages, and keeps unchanged data as is', () => {
  const list = {
    items: [
      { id: 1, unread: true },
      { id: 2, unread: true },
    ],
  };
  expect(clearUnread(list, 1)).toEqual({
    items: [
      { id: 1, unread: false },
      { id: 2, unread: true },
    ],
  });
  expect(clearUnread(list, 3)).toBe(list);
  const pages = { pages: [list, { items: [{ id: 5, unread: false }] }], pageParams: [1, 2] };
  const next = clearUnread(pages, 2) as typeof pages;
  expect(next.pages[0].items[1].unread).toBe(false);
  expect(next.pages[1]).toBe(pages.pages[1]);
  expect(clearUnread(pages, 5)).toBe(pages);
  expect(clearUnread(undefined, 1)).toBeUndefined();
});

test('pull-to-refresh trims an infinite list to its first page', () => {
  const d = { pages: ['a', 'b', 'c'], pageParams: [1, 2, 3] };
  expect(firstPageOnly(d)).toEqual({ pages: ['a'], pageParams: [1] });
  const one = { pages: ['a'], pageParams: [1] };
  expect(firstPageOnly(one)).toBe(one);
  expect(firstPageOnly(undefined)).toBeUndefined();
});
