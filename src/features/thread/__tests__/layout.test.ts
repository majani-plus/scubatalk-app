import type { Post } from 'scubatalk-client';
import { type PageLike, postsPerPage, progress, threadRows, threadTotal } from '../layout';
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

test('progress', () => {
  expect(progress(undefined, 100, false)).toBe(0);
  expect(progress(25, 100, false)).toBe(0.25);
  expect(progress(130, 100, false)).toBe(1);
  expect(progress(3, 100, true)).toBe(1);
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
