import type { Conversation } from 'scubatalk-sdk';
import { mergePages } from '../pages';

const page = (n: number, totalPages: number, ...ids: number[]) =>
  ({ id: 9, page: n, totalPages, items: ids.map((id) => ({ id })) }) as unknown as Conversation;
const shape = (d: ReturnType<typeof mergePages>) =>
  d.pages.map((p) => [p.page, p.totalPages, p.items.map((m) => m.id)]);

test('a new message shows on the loaded last page', () => {
  expect(shape(mergePages(mergePages(undefined, [page(2, 2, 21)]), [page(2, 2, 21, 22)]))).toEqual([[2, 2, [21, 22]]]);
});

test('a message that starts a new page is added after the filled last page', () => {
  const d = mergePages(undefined, [page(1, 1, 1, 2)]);
  const next = mergePages(d, [page(2, 2, 4), page(1, 2, 1, 2, 3)]);
  expect(shape(next)).toEqual([
    [1, 2, [1, 2, 3]],
    [2, 2, [4]],
  ]);
  expect(next.pageParams).toEqual([1, 2]);
});

test('reading far back keeps its place and learns there is more', () => {
  const d = mergePages(undefined, [page(2, 5, 21)]);
  expect(shape(mergePages(d, [page(6, 6, 101)]))).toEqual([[2, 6, [21]]]);
});
