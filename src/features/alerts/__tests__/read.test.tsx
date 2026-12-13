import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { Alert, ScubaTalk } from 'scubatalk-client';
import type { MockSite } from 'scubatalk-client/testing';
import { setAlertRead, useToggleAlertRead } from '../queries';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));
// The app's client, pointed at the SDK's mock site.
jest.mock('@/sdk/client', () => {
  const { ScubaTalk } = jest.requireActual<typeof import('scubatalk-client')>('scubatalk-client');
  const { createMockSite, page, reply } =
    jest.requireActual<typeof import('scubatalk-client/testing')>('scubatalk-client/testing');
  const visitor = { conversations_unread: '1', alerts_unviewed: '0', total_unread: '1' };
  const site = createMockSite([
    ['GET', '/misc/style', () => reply.html(page({ loggedIn: true }))],
    ['POST', /^\/account\/alert-toggle\?alert_id=5$/, () => reply.json({ status: 'ok', visitor })],
    ['POST', /^\/account\/alert-toggle\?alert_id=6$/, () => reply.noPermission()],
  ]);
  return { db: new ScubaTalk({ fetch: site.fetch, minIntervalMs: 100, cookieMode: 'platform' }), site };
});
const { db, site } = jest.requireMock<{ db: ScubaTalk; site: MockSite }>('@/sdk/client');

const alert = (id: number, unread: boolean) => ({ id, unread, text: '', html: '' }) as Alert;

test('marking an alert read sends unread=0 like the site, and the reply updates the badge counts', async () => {
  await setAlertRead(5, false);
  const [req] = site.calls('POST', /alert-toggle/);
  expect(await req.text()).toMatch(/name="unread"\r\n\r\n0\r\n/);
  expect(db.visitor).toMatchObject({ alertsUnviewed: 0, conversationsUnread: 1 });
});

test('tapping an unread alert reads it at once, and puts it back if the site refuses', async () => {
  // No garbage-collection timers: they would keep Jest alive.
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const seed = (a: Alert) =>
    qc.setQueryData(['alerts'], { pageParams: [1], pages: [{ items: [a], page: 1, totalPages: 1 }] });
  const unread = () => qc.getQueryData<{ pages: { items: Alert[] }[] }>(['alerts'])!.pages[0].items[0].unread;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useToggleAlertRead(), { wrapper });

  seed(alert(5, true));
  await act(async () => {
    await result.current.mutateAsync(alert(5, true));
    await new Promise((r) => setTimeout(r, 0)); // let the query cache notify inside act
  });
  expect(unread()).toBe(false);

  seed(alert(6, true));
  await act(async () => {
    await result.current.mutateAsync(alert(6, true)).catch(() => {});
    await new Promise((r) => setTimeout(r, 0));
  });
  expect(unread()).toBe(true);
});
