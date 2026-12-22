import { ScubaTalk } from 'scubatalk-sdk';
import { createDemoSite } from '../site';

// Every SDK call the demo screens make parses into real content, strictly, with no unrouted request.
test('the demo site serves every screen the store shots use', async () => {
  const misses: string[] = [];
  const art = {
    sketch: 'https://example.invalid/sketch.jpg',
    reactions: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `https://example.invalid/${n}.png`),
  };
  const site = createDemoSite(art, (m, p) => misses.push(`${m} ${p}`));
  const db = new ScubaTalk({ fetch: site.fetch, cookieMode: 'jar', minIntervalMs: 100, strict: true });

  const forums = await db.forums.list();
  expect(forums.map((c) => c.title)).toContain('Technical diving');
  expect(forums[0].forums[0].lastPost?.user?.name).toBeTruthy();
  expect(db.loggedIn).toBe(true);
  expect(db.user?.name).toBe('TidepoolTess');

  const feed = await db.feeds.newPosts();
  expect(feed.items.length).toBeGreaterThan(8);
  expect(feed.items[0].author?.name).toBeTruthy();
  expect((await db.feeds.unreadPosts()).items.every((t) => t.unread)).toBe(true);
  expect((await db.threads.watched()).items).toHaveLength(3);
  expect((await db.forums.watched()).length).toBe(2);
  expect((await db.forums.get(31)).items[0].title).toMatch(/Trip report|manta/i);

  const trip = await db.threads.unread(101);
  expect(trip.title).toMatch(/manta/);
  expect(trip.prefix).toBe('Trip report');
  expect(trip.forum?.title).toBe('Dive Travel');
  // The first unread post is on page 2: the app opens there, below "New since your last visit".
  expect([trip.page, trip.totalPages]).toEqual([2, 2]);
  expect(trip.items.map((x) => [x.position, x.unread])).toEqual([
    [11, true],
    [12, true],
    [13, true],
  ]);
  expect(trip.items[1].canEdit).toBe(true);
  expect(trip.canReply).toBe(true);
  const first = await db.threads.get(101);
  expect(first.items).toHaveLength(10);
  expect(first.items[0].html).toContain('https://example.invalid/sketch.jpg');
  expect(first.items[0].reactions.length).toBe(2);
  // Reaction icons are the demo's own: nothing loads from scubaboard.com.
  expect(db.reactionTypes.map((r) => [r.id, r.imageUrl])).toEqual(art.reactions.map((u, i) => [i + 1, u]));

  const q = await db.threads.get(102);
  expect(q.items.find((x) => x.isSolution)?.votes?.score).toBe(23);
  const poll = await db.threads.get(103);
  expect(poll.poll?.results?.find((r) => r.voted)?.text).toBe('Shears');
  expect((await db.posts.get(10113)).focusPostId).toBe(10113);
  expect((await db.threads.replyForm(101)).attachmentHash).toBe('demo');

  const alerts = await db.alerts.list();
  expect(alerts.items).toHaveLength(8);
  expect(alerts.items[2].text).toMatch(/^ReefCheckRia reacted to your post in the thread .+ with Like\.$/);

  const room = await db.chat.room();
  expect(room.messages.length).toBeGreaterThan(8);
  expect(room.canPost).toBe(true);
  await db.chat.since(room.lastId);

  const dms = await db.messages.list();
  expect(dms.items[0].unread).toBe(true);
  expect((await db.messages.get(dms.items[0].id)).items).toHaveLength(4);

  const form = await db.search.form();
  expect(form.forums.length).toBeGreaterThan(5);
  expect(form.orders).toHaveLength(3);
  const found = await db.search.query('manta');
  expect(found.items.map((r) => [r.kind, r.replies])).toEqual([
    ['Thread', 12],
    ['Thread', 21],
    ['Post #2', undefined],
    ['Thread', 17],
  ]);
  const byNell = await db.search.query('', { users: ['nudibranchnell'] });
  expect(byNell.items.length).toBeGreaterThan(0);
  expect(byNell.items.every((r) => r.author?.name === 'NudibranchNell')).toBe(true);
  await expect(db.search.query('', { users: ['nobody'] })).rejects.toMatchObject({
    code: 'NOT_FOUND',
    message: expect.stringContaining('the following members could not be found: nobody'),
    details: ['The following members could not be found: nobody.'],
  });
  expect((await db.members.find('nu')).map((m) => [m.id, m.name])).toEqual([[5002, 'NudibranchNell']]);
  await db.forums.markAllRead({ before: new Date() });

  const me = await db.members.get(5001);
  expect(me.name).toBe('TidepoolTess');
  expect(me.messages).toBe(1284);
  expect((await db.members.about(5001)).fields['Dive classification']).toBe('Advanced diver');
  expect((await db.account.profile.get()).customFields.length).toBe(3);

  await db.auth.refreshVisitor();
  expect(db.visitor.alertsUnviewed).toBe(3);
  expect(misses).toEqual([]);
});
