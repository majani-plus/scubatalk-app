import type { Alert } from 'scubatalk-client';
import { setAlertUnread } from '../queries';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

const a = (id: number, unread: boolean) => ({ id, unread, text: '', html: '' }) as Alert;

test('setAlertUnread flips one alert across pages', () => {
  const data = {
    pageParams: [1, 2],
    pages: [
      { items: [a(1, true)], page: 1, totalPages: 2 },
      { items: [a(2, false), a(3, true)], page: 2, totalPages: 2 },
    ],
  };
  const next = setAlertUnread(data, 2, true)!;
  expect(next.pages[1].items.map((x) => x.unread)).toEqual([true, true]);
  expect(next.pages[0].items[0].unread).toBe(true);
  expect(data.pages[1].items[0].unread).toBe(false);
  expect(setAlertUnread(undefined, 1, false)).toBeUndefined();
});
