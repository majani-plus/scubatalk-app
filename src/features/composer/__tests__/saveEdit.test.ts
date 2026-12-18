import type { ScubaTalk } from 'scubatalk-sdk';
import { cachedPost } from '@/sdk/hooks';
import { queryClient } from '@/sdk/query';
import { saveEdit } from '../saveEdit';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));
// The app's client, pointed at the SDK's mock site. Post 7 saves (after `gate` opens); post 8 is refused.
const mockGate: { open?: () => void } = {};
jest.mock('@/sdk/client', () => {
  const { ScubaTalk } = jest.requireActual<typeof import('scubatalk-sdk')>('scubatalk-sdk');
  const { createMockSite, page, reply } =
    jest.requireActual<typeof import('scubatalk-sdk/testing')>('scubatalk-sdk/testing');
  const saved =
    '<article class="message message--post js-post" data-author="member1" data-content="post-7" id="js-post-7">' +
    '<a class="username" data-user-id="1001">member1</a><div class="message-body"><div class="bbWrapper">Saved <b>text</b></div></div></article>';
  const site = createMockSite([
    ['GET', '/misc/style', () => reply.html(page({ loggedIn: true }))],
    [
      'POST',
      '/posts/7/edit',
      () =>
        new Promise<Response>((done) => {
          mockGate.open = () => done(reply.json({ status: 'ok', html: { content: saved } }));
        }),
    ],
    ['POST', '/posts/8/edit', () => reply.noPermission()],
  ]);
  return { db: new ScubaTalk({ fetch: site.fetch, minIntervalMs: 100, cookieMode: 'platform' }), site };
});
jest.requireMock<{ db: ScubaTalk }>('@/sdk/client');

const seed = () =>
  queryClient.setQueryData(['thread', 1, 'first'], {
    pages: [
      {
        id: 1,
        items: [
          { id: 7, html: 'Old seven' },
          { id: 8, html: 'Old eight' },
        ],
      },
    ],
    pageParams: [1],
  });

test('an edit shows at once, then the site’s rendering', async () => {
  seed();
  const save = saveEdit(7, '<p>New text</p>', { thread: 1 });
  expect(cachedPost(7)?.html).toBe('<p>New text</p>');
  while (!mockGate.open) await new Promise((r) => setTimeout(r, 20)); // the request reaches the mock site
  mockGate.open();
  await save;
  expect(cachedPost(7)?.html).toBe('Saved <b>text</b>');
  expect(cachedPost(8)?.html).toBe('Old eight');
});

test('a failed edit puts the old text back and still fails', async () => {
  seed();
  await expect(saveEdit(8, '<p>Nope</p>', { thread: 1 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  expect(cachedPost(8)?.html).toBe('Old eight');
});
