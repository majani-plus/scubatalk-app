/* eslint-disable @typescript-eslint/no-require-imports -- modules load after the mocks and the remembered user are set */
import type { QueryClient } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';

// A fake SDK client: login state is whatever the last parsed page said.
const mockDb = {
  loggedIn: false,
  user: undefined as { id: number; name: string } | undefined,
  visitor: { conversationsUnread: 0, alertsUnviewed: 0, totalUnread: 0 },
  on: () => () => {},
  auth: { refreshVisitor: () => Promise.resolve() },
};
jest.mock('../client', () => ({ db: mockDb }));
jest.mock('../query', () => {
  const { QueryClient: Client } = require('@tanstack/react-query');
  return { queryClient: new Client({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } }) };
});

const { storage } = require('@/services/storage') as typeof import('@/services/storage');
storage.set('session.lastUser', JSON.stringify({ id: 7, name: 'ann' }));
const { useSession } = require('../session') as typeof import('../session');
const { queryClient } = require('../query') as { queryClient: QueryClient };

const run = (key: string, fn: () => Promise<unknown>) =>
  act(async () => {
    await queryClient.fetchQuery({ queryKey: [key], queryFn: fn }).catch(() => {});
  });

test('the remembered user survives until a site page says otherwise', async () => {
  const { result } = await renderHook(() => useSession());
  expect(result.current).toMatchObject({ loggedIn: true, checking: false, user: { id: 7 } });

  // Not a site page, a failed request, and a cache patch: still logged in, user still remembered.
  await run('app-status', async () => ({ disabled: false }));
  await run('forums', () => Promise.reject(new Error('offline')));
  await act(async () => void queryClient.setQueryData(['thread', 1], { pages: [] }));
  expect(result.current).toMatchObject({ loggedIn: true, user: { id: 7 } });
  expect(storage.getString('session.lastUser')).toBeDefined();

  // A page loads and the site says logged out (session ended while the app was closed).
  await run('forums', async () => []);
  expect(result.current).toMatchObject({ loggedIn: false, checking: false, user: undefined });
  expect(storage.getString('session.lastUser')).toBeUndefined();

  // Logged in again: the page shows the user.
  mockDb.loggedIn = true;
  mockDb.user = { id: 9, name: 'bo' };
  await run('feed', async () => []);
  expect(result.current).toMatchObject({ loggedIn: true, user: { id: 9 } });
  expect(JSON.parse(storage.getString('session.lastUser')!)).toMatchObject({ id: 9 });
});
