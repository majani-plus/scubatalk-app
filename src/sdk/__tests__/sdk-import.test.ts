import { parseContent, ScubaTalk } from 'scubatalk-client';
import { createMockSite, page, reply } from 'scubatalk-client/testing';

test('the SDK loads from the workspace source and runs against the mock site', async () => {
  const site = createMockSite([
    ['GET', '/forums/', () => reply.html(page({ body: '<div class="block--category"></div>' }))],
  ]);
  const db = new ScubaTalk({ fetch: site.fetch, minIntervalMs: 100, cookieMode: 'platform' });
  const res = await db.page('/forums/');
  expect(res.status).toBe(200);
  expect(parseContent('<b>hi</b>')[0].type).toBe('paragraph');
});
