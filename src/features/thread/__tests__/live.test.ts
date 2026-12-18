import type { Post } from 'scubatalk-sdk';
import { appendNewPosts, loadedLastPage, newestDate } from '../live';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const post = (id: number, position: number, date: number) => ({ id, position, date, unread: true }) as unknown as Post;
const data = (page: number, totalPages: number, items: Post[]) => ({
  pages: [
    { id: 9, page: 1, totalPages, items: [post(1, 1, 100)] },
    { id: 9, page, totalPages, items },
  ],
  pageParams: [null, null],
});

test('the newest date comes from the loaded last page only', () => {
  const d = data(3, 3, [post(41, 41, 400), post(42, 42, 420)]);
  expect(newestDate(d.pages)).toBe(420);
  expect(newestDate(data(2, 3, [post(21, 21, 200)]).pages)).toBeUndefined();
  expect(loadedLastPage(data(2, 3, []).pages)).toBeUndefined();
});

test('new posts go at the end of the last page, once each, in thread order, not marked unread', () => {
  const d = data(3, 3, [post(41, 41, 400), post(42, 42, 420)]);
  const next = appendNewPosts(d, [post(44, 44, 440), post(42, 42, 420), post(43, 43, 430)]);
  expect(next?.pages[1].items.map((p) => p.id)).toEqual([41, 42, 43, 44]);
  expect(next?.pages[1].items.slice(2).every((p) => !p.unread)).toBe(true);
  expect(next?.pages[0]).toBe(d.pages[0]);
});

test('nothing new, or not on the last page: the same data', () => {
  const d = data(3, 3, [post(41, 41, 400)]);
  expect(appendNewPosts(d, [post(41, 41, 400)])).toBe(d);
  const mid = data(2, 3, [post(21, 21, 200)]);
  expect(appendNewPosts(mid, [post(44, 44, 440)])).toBe(mid);
  expect(appendNewPosts(undefined, [post(44, 44, 440)])).toBeUndefined();
});
