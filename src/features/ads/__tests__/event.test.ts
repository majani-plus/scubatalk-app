import type { Ad } from 'scubatalk-sdk';
import { eventDue, pickEvent } from '../event';

const site = 'https://scubaboard.com/community';
const ad = (name: string, url: string, more: Partial<Ad> = {}): Ad => ({
  position: 'container_breadcrumb_top_below',
  url,
  imageUrl: `${site}/data/${name}.gif`,
  countsViews: false,
  countsClicks: false,
  ...more,
});
const trip = `${site}/threads/invasion.670000/`;

test("the event is ScubaBoard's own banner, the counted copy first; never an advertiser, Go Red or a tall ad", () => {
  const counted = ad('bottom', trip, { countsViews: true });
  const others = [
    ad('dan', 'https://dan.example/', { countsViews: true }),
    ad('red', `${site}/account/upgrades`, { countsViews: true }),
    ad('tall', trip, { position: 'container_sidebar_above', countsViews: true }),
  ];
  expect(pickEvent([...others, ad('top', trip), counted])).toBe(counted);
  expect(pickEvent(others)).toBeUndefined();
});

test('shows once a day, not after it is closed until the banner changes, and only to the member it was found for', () => {
  const now = new Date(2026, 11, 23, 20).getTime();
  const event = ad('trip', trip);
  const base = { found: { user: 7, at: now - 3_600_000, ad: event }, user: 7 };
  expect(eventDue(base, now)).toBe(event);
  expect(eventDue({ ...base, shownAt: now - 3_600_000 }, now)).toBeUndefined();
  expect(eventDue({ ...base, shownAt: now - 22 * 3_600_000 }, now)).toBe(event);
  expect(eventDue({ ...base, closed: event.imageUrl }, now)).toBeUndefined();
  expect(eventDue({ ...base, closed: 'an older banner' }, now)).toBe(event);
  expect(eventDue({ ...base, user: 0 }, now)).toBeUndefined();
  expect(eventDue(base, now + 8 * 86_400_000)).toBeUndefined();
  expect(eventDue({ user: 7 }, now)).toBeUndefined();
});
