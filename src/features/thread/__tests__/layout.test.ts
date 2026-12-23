import type { Post } from 'scubatalk-sdk';
import {
  metaLine,
  openingPlan,
  type PageLike,
  pillPath,
  postsPerPage,
  progressMap,
  quotePlan,
  QUOTE_MAX_PAGES,
  readingProgress,
  type Row,
  threadRows,
  threadTotal,
  wantsPageBefore,
} from '../layout';
import { hasDraft, quoteBBCode, withQuote } from '../quote';

const post = (position: number, unread = false) =>
  ({ id: 1000 + position, position, unread, author: { id: 7, name: 'ann' } }) as unknown as Post;
/** Site page `page` of `totalPages`, 10 posts a page, the last one holding `lastCount`. */
const page = (
  n: number,
  totalPages: number,
  opts: { lastCount?: number; unreadFrom?: number; repeatOp?: boolean } = {},
) => {
  const count = n === totalPages ? (opts.lastCount ?? 10) : 10;
  const items = Array.from({ length: count }, (_, i) =>
    post((n - 1) * 10 + i + 1, (n - 1) * 10 + i + 1 >= (opts.unreadFrom ?? 1e9)),
  );
  return { page: n, totalPages, items: opts.repeatOp && n > 1 ? [post(1), ...items] : items } satisfies PageLike;
};
const kinds = (rows: ReturnType<typeof threadRows>['rows']) =>
  rows.map((r) => (r.kind === 'post' ? `${r.collapsed ? 'op' : '#'}${r.post.position}` : r.kind));

test('page size and total: exact once the last page is in, else estimated', () => {
  expect(postsPerPage([page(3, 5, { repeatOp: true })])).toBe(10);
  expect(postsPerPage([page(5, 5)])).toBeUndefined();
  expect(threadTotal([page(2, 3)])).toEqual({ n: 30, exact: false });
  expect(threadTotal([page(2, 3), page(3, 3, { lastCount: 4 })])).toEqual({ n: 24, exact: true });
  expect(threadTotal([])).toBeUndefined();
});

test('reading from the start: the first post in full, no gap', () => {
  const { rows } = threadRows({ pages: [page(1, 2)] });
  expect(kinds(rows).slice(0, 3)).toEqual(['#1', '#2', '#3']);
});

test('opened from an alert on page 2: post #1, a gap of 9, then #11 on', () => {
  const pages = [page(2, 3)];
  expect(kinds(threadRows({ pages }).rows).slice(0, 2)).toEqual(['op-loading', 'gap']);
  const { rows } = threadRows({ pages, op: post(1) });
  expect(kinds(rows).slice(0, 3)).toEqual(['op1', 'gap', '#11']);
  expect(rows[1]).toEqual({ kind: 'gap', count: 9 });
});

test('a forum that repeats post #1 on later pages shows it once', () => {
  const { rows } = threadRows({ pages: [page(2, 3, { repeatOp: true })] });
  expect(kinds(rows).slice(0, 3)).toEqual(['op1', 'gap', '#11']);
});

test('landing on the first unread post hides the earlier ones on its page behind the gap', () => {
  const pages = [page(3, 3, { lastCount: 6, unreadFrom: 24 })];
  const landed = threadRows({ pages, op: post(1), cut: 1024 });
  expect(kinds(landed.rows)).toEqual(['op1', 'gap', '#24', '#25', '#26']);
  expect(landed.hidden).toBe(3);
  expect(landed.rows[1]).toEqual({ kind: 'gap', count: 22 });

  // "Show earlier" reveals them: now the new-posts divider sits where reading resumes.
  const all = threadRows({ pages, op: post(1) });
  expect(kinds(all.rows).slice(0, 6)).toEqual(['op1', 'gap', '#21', '#22', '#23', 'divider']);
  expect(all.rows[1]).toEqual({ kind: 'gap', count: 19 });
});

test('a single page thread landing mid-page: gap counts only the hidden posts', () => {
  const { rows } = threadRows({ pages: [page(1, 1, { lastCount: 8 })], cut: 1005 });
  expect(kinds(rows)).toEqual(['op1', 'gap', '#5', '#6', '#7', '#8']);
  expect(rows[1]).toEqual({ kind: 'gap', count: 3 });
});

test('only the last page loaded (jump to latest): gap from post numbers', () => {
  const { rows } = threadRows({ pages: [page(12, 12, { lastCount: 3 })], op: post(1) });
  expect(rows[1]).toEqual({ kind: 'gap', count: 109 });
});

test('the first post stays a preview when the reader came for a later post, unless it is the one', () => {
  const pages = [page(1, 1, { lastCount: 5, unreadFrom: 2 })];
  expect(kinds(threadRows({ pages, cut: 1002, collapseOp: true }).rows).slice(0, 2)).toEqual(['op1', '#2']);
  expect(kinds(threadRows({ pages, cut: 1001, collapseOp: true }).rows).slice(0, 2)).toEqual(['#1', '#2']);
});

test('reading progress follows the posts, continuously', () => {
  const post = (id: number, position: number, collapsed?: boolean): Row => ({
    kind: 'post',
    post: { id, position } as Post,
    collapsed,
  });
  // The first post's preview, the gap, then #41–#43 of 100; header 100 tall, rows 200 apart (190 + 10 gap).
  const rows: Row[] = [post(1, 1, true), { kind: 'gap', count: 39 }, post(41, 41), post(42, 42), post(43, 43)];
  const heights = new Map([
    ['1', 190],
    ['gap', 190],
    ['41', 190],
    ['42', 190],
  ]); // #43 not measured yet: average height.
  const m = progressMap(rows, heights, 110, 10, 100);
  expect(m.starts).toEqual([110, 310, 510, 710, 910, 1100]);
  expect(m.lo).toEqual([40, 40, 40, 41, 42]);
  expect(m.hi).toEqual([40, 40, 41, 42, 43]);
  // 1100 of content in a 500 window: 600 of scroll.
  // At the top the line is in the header: everything above #41 counts as read.
  expect(readingProgress(0, 500, 1100, m)).toBe(0.4);
  // Halfway: the line (300 + 250 = 550) is a fifth into #41.
  expect(readingProgress(300, 500, 1100, m)).toBeCloseTo(0.402);
  // Every point scrolled moves it; it never goes backwards.
  expect(readingProgress(301, 500, 1100, m)).toBeGreaterThan(readingProgress(300, 500, 1100, m));
  // At the bottom the line reaches the end of #43.
  expect(readingProgress(600, 500, 1100, m)).toBe(0.43);
  expect(readingProgress(700, 500, 1100, m)).toBe(0.43);
  // The thread's last post read: 1. Unknown total: 0.
  expect(readingProgress(600, 500, 1100, { ...m, total: 43 })).toBe(1);
  expect(readingProgress(0, 500, 1100, { ...m, total: 0 })).toBe(0);
  // Short content that doesn't scroll counts as read to the end.
  expect(readingProgress(0, 2000, 1100, m)).toBe(0.43);
});

test('quote plan', () => {
  // Two pages above the first loaded one: load them.
  expect(quotePlan({ thread: 7, page: 3 }, 7, 5)).toEqual({ kind: 'load', pages: 2 });
  expect(quotePlan({ thread: 7, page: 1 }, 7, 1 + QUOTE_MAX_PAGES)).toEqual({ kind: 'load', pages: QUOTE_MAX_PAGES });
  // Too far back: reopen at the post instead of fetching every page in between.
  expect(quotePlan({ thread: 7, page: 1 }, 7, 2 + QUOTE_MAX_PAGES)).toEqual({ kind: 'jump' });
  // On a loaded (or later) page but not in the list (deleted, moved): reopen at it.
  expect(quotePlan({ thread: 7, page: 5 }, 7, 5)).toEqual({ kind: 'jump' });
  // Quoted from another thread.
  expect(quotePlan({ thread: 8, page: 1 }, 7, 5)).toEqual({ kind: 'other' });
});

test('quoting a selection appends to the reply draft', () => {
  const q = quoteBBCode({ id: 5, author: { id: 9, name: 'Bo "B" b' } } as Post, '  some words ');
  expect(q).toBe('[QUOTE="Bo B b, post: 5, member: 9"]\nsome words\n[/QUOTE]\n\n');
  expect(JSON.parse(withQuote(undefined, q))).toEqual({ body: q });
  expect(JSON.parse(withQuote('{"title":"t","body":"hello\\n"}', q))).toEqual({ title: 't', body: `hello\n\n${q}` });
  expect(JSON.parse(withQuote('not json', q))).toEqual({ body: q });
});

test('a reply draft counts once something is written', () => {
  expect(hasDraft(undefined)).toBe(false);
  expect(hasDraft('{"title":"","body":"  \n"}')).toBe(false);
  expect(hasDraft('{"body":"half a thought"}')).toBe(true);
  expect(hasDraft('null')).toBe(false);
  expect(hasDraft('{')).toBe(false);
});

test('opening plan: partly read opens at the first unread post', () => {
  const read = (n: number) => ({ ...post(n), unread: false }) as Post;
  const unread = (n: number) => ({ ...post(n), unread: true }) as Post;
  const pg = (page: number, totalPages: number, items: Post[], focusPostId?: number) => ({
    page,
    totalPages,
    items,
    focusPostId,
  });
  // Page 3 of 5, read up to #23: the site names #24.
  expect(openingPlan(pg(3, 5, [read(21), read(22), read(23), unread(24), unread(25)], 1024))).toEqual({
    kind: 'unread',
    firstUnread: 1024,
    cut: true,
  });
  // No anchor from the site: the first unread post on the page (never #1).
  expect(openingPlan(pg(3, 5, [read(21), unread(22)]))).toEqual({ kind: 'unread', firstUnread: 1022, cut: true });
  // A one-page thread shows all its posts (no gap), the divider marks the first unread.
  expect(openingPlan(pg(1, 1, [read(1), read(2), unread(3)]))).toEqual({
    kind: 'unread',
    firstUnread: 1003,
    cut: false,
  });
});

test('opening plan: never opened or fully read opens at the last page', () => {
  const read = (n: number) => ({ ...post(n), unread: false }) as Post;
  const unread = (n: number) => ({ ...post(n), unread: true }) as Post;
  // Never opened: the site sends you to an unread #1.
  expect(openingPlan({ page: 1, totalPages: 9, items: [unread(1), unread(2)], focusPostId: 1001 })).toEqual({
    kind: 'last',
  });
  // Fully read: the site sends you to the latest post, which you've read.
  expect(openingPlan({ page: 9, totalPages: 9, items: [read(81), read(82)], focusPostId: 1082 })).toEqual({
    kind: 'last',
  });
  // Logged out (no read marks at all).
  expect(openingPlan({ page: 1, totalPages: 9, items: [read(1), read(2)] })).toEqual({ kind: 'last' });
});

test('a short last page brings the page before it', () => {
  const page = (n: number, total: number, count: number) => ({
    page: n,
    totalPages: total,
    items: Array.from({ length: count }, (_, i) => post((n - 1) * 10 + i + 1)),
  });
  expect(wantsPageBefore(page(9, 9, 2))).toBe(true);
  expect(wantsPageBefore(page(9, 9, 3))).toBe(false);
  // Only the last page, and never before page 1.
  expect(wantsPageBefore(page(8, 9, 2))).toBe(false);
  expect(wantsPageBefore(page(1, 1, 1))).toBe(false);
  // A forum that repeats #1 on later pages: it doesn't count.
  expect(wantsPageBefore({ page: 2, totalPages: 2, items: [post(1), post(11), post(12)] })).toBe(true);
});

test('the divider sits above the first unread post when the list starts there', () => {
  const unread = (n: number) => ({ ...post(n), unread: true }) as Post;
  const pages = [{ page: 3, totalPages: 5, items: [post(21), unread(22), unread(23)] }];
  const { rows } = threadRows({ pages, op: post(1), cut: 1022, newFirst: true });
  expect(rows.map((r) => (r.kind === 'post' ? r.post.position : r.kind))).toEqual([1, 'gap', 'divider', 22, 23]);
});

test('pill outline path: starts top centre, runs clockwise, has the right length', () => {
  const { d, length } = pillPath(300, 60, 2);
  // Radius 29 (inside the stroke): two 240 straights plus a full circle.
  expect(length).toBeCloseTo(2 * 240 + 2 * Math.PI * 29);
  expect(d.startsWith('M 150 1 L 270 1 A 29 29 0 0 1 270 59 L 30 59 A 29 29 0 0 1 30 1')).toBe(true);
  // Not laid out yet: no length, nothing drawn.
  expect(pillPath(0, 0, 2).length).toBe(0);
});

test('metaLine breaks only after a separator, keeping each part whole', () => {
  const line = metaLine(['DrysuitDmitri', '30 Oct', false, '5 replies', '842 views', undefined]);
  expect(line).toBe('DrysuitDmitri\u00a0· 30\u00a0Oct\u00a0· 5\u00a0replies\u00a0· 842\u00a0views');
  expect(line.split(' ')).toEqual([
    'DrysuitDmitri\u00a0·',
    '30\u00a0Oct\u00a0·',
    '5\u00a0replies\u00a0·',
    '842\u00a0views',
  ]);
});

const banner = {
  position: 'container_header',
  url: 'https://dan.example/',
  imageUrl: 'https://scubaboard.com/dan.jpg',
  countsViews: false,
  countsClicks: false,
};
const tallAd = { ...banner, position: 'container_sidebar_above', imageUrl: 'https://scubaboard.com/tall.gif' };
const ads = [banner, tallAd];

test('ads: a banner after the first post of each site page, tall ads only once the last page is in', () => {
  const p1 = { ...page(1, 2), ads };
  const p2 = { ...page(2, 2, { lastCount: 3, repeatOp: true }), ads };
  const one = threadRows({ pages: [p1] });
  expect(kinds(one.rows).slice(0, 3)).toEqual(['#1', 'ad', '#2']);
  expect(one.endAds).toEqual([]);
  const both = threadRows({ pages: [p1, p2] });
  expect(kinds(both.rows).slice(-5)).toEqual(['#10', '#11', 'ad', '#12', '#13']);
  expect(both.endAds).toEqual([tallAd]);
});

test('ads: landing on a later post, the banner follows that post, not the first-post preview', () => {
  const { rows } = threadRows({ pages: [{ ...page(2, 2), ads }], op: post(1), cut: 1015 });
  expect(kinds(rows).slice(0, 5)).toEqual(['op1', 'gap', '#15', 'ad', '#16']);
});

test('ads: never the last row (one-post thread): the banner joins the ads after the thread', () => {
  const r = threadRows({ pages: [{ ...page(1, 1, { lastCount: 1 }), ads }] });
  expect(kinds(r.rows)).toEqual(['#1']);
  expect(r.endAds).toEqual([banner, tallAd]);
});
