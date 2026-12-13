import { mergeReactions, reactionCounts, reactionSummary, reactionTotal } from '../reactions';

test('always lists all 8 reactions, preferring site ids, titles and images', () => {
  // ScubaBoard's own ids: Sadness is 8, Confusing 6, Disagree 7.
  const none = mergeReactions([], 'https://x.test/community');
  expect(none.map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 8, 6, 7]);
  expect(none[0]).toMatchObject({
    title: 'Like',
    imageUrl: 'https://x.test/community/styles/scubaboard/reactions/like64x64.png',
  });
  expect(none[5]).toMatchObject({ id: 8, title: 'Sadness' });

  // The site's 32px image is swapped for its 64px one.
  const site = mergeReactions([{ id: 1, title: 'Like', imageUrl: 'https://s.test/r/like32x32.png' }]);
  expect(site[0].imageUrl).toBe('https://s.test/r/like64x64.png');

  const partial = mergeReactions([
    { id: 1, title: 'Like' },
    { id: 3, title: 'Bullseye!' },
    { id: 7, title: 'Disagree' },
  ]);
  expect(partial).toHaveLength(8);
  expect(partial.map((r) => r.title)).toEqual([
    'Like',
    'Brilliant!',
    'Bullseye!',
    'Thanks',
    'Funny',
    'Sadness',
    'Confusing',
    'Disagree',
  ]);
  expect(partial[7].id).toBe(7);

  // Renamed on the site: matched by id, site title wins, colour still from tokens.
  const renamed = mergeReactions([{ id: 2, title: 'Genius' }]);
  expect(renamed[1]).toMatchObject({ id: 2, title: 'Genius', color: '#FFC21A' });
});

test('counts who-reacted entries per reaction, in first-seen order', () => {
  const e = (user: number, id: number, title: string) => ({
    user: { id: user, name: `u${user}`, url: '' },
    reaction: { id, title },
  });
  expect(reactionCounts([e(1, 1, 'Like'), e(2, 4, 'Thanks'), e(3, 1, 'Like')])).toEqual([
    { id: 1, title: 'Like', n: 2 },
    { id: 4, title: 'Thanks', n: 1 },
  ]);
});

test("prefers the site's per-reaction totals over the loaded page", () => {
  const e = (user: number, id: number, title: string) => ({
    user: { id: user, name: `u${user}`, url: '' },
    reaction: { id, title },
  });
  const site = [
    { reactionId: 1, count: 40 },
    { reactionId: 8, count: 2 },
    { reactionId: 3, count: 0 },
  ];
  expect(reactionCounts([e(1, 1, 'Like')], site)).toEqual([
    { id: 1, title: 'Like', n: 40 },
    { id: 8, title: '', n: 2 },
  ]);
});

test('reads the total from the site summary line', () => {
  expect(reactionTotal(undefined)).toBe(0);
  expect(reactionTotal('jborg')).toBe(1);
  expect(reactionTotal('jborg and Pisa')).toBe(2);
  expect(reactionTotal('You, jborg and Pisa')).toBe(3);
  expect(reactionTotal('Seefa, Antonios (Holy Diver) and 3 others')).toBe(5);
  expect(reactionTotal('A, B and 1 other')).toBe(3);
  expect(reactionTotal('A, B and 1,204 others')).toBe(1206);
});

test('footer summary follows a reaction you added or took back', () => {
  const like = { id: 1, title: 'Like' };
  // Added Thanks since load: one more, and its icon shows first.
  expect(reactionSummary({ reactions: [like], reactionsText: 'jborg and Pisa', myReactionId: 4 })).toEqual({
    ids: [4, 1],
    total: 3,
  });
  // The line says "You" but you took it back.
  expect(reactionSummary({ reactions: [like], reactionsText: 'You and jborg' })).toEqual({ ids: [1], total: 1 });
  expect(reactionSummary({ reactions: [like], reactionsText: 'You' })).toEqual({ ids: [], total: 0 });
  expect(reactionSummary({ reactions: [], myReactionId: 2 })).toEqual({ ids: [2], total: 1 });
});
