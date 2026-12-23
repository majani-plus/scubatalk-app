import { supporterBadge } from '@/ui/Supporter';
import { supportCardDue } from '../cardDue';

const DAY = 86_400_000;
const now = 1000 * DAY;
const regular = { firstLaunch: now - 30 * DAY, activeDays: 12, engagements: 40, asks: [], declined: false };

test('the support card: regulars after a long thread, rarely, never after "No thanks"', () => {
  expect(supportCardDue(regular, 25, now)).toBe(true);
  expect(supportCardDue(regular, 5, now)).toBe(false);
  expect(supportCardDue({ ...regular, firstLaunch: now - 3 * DAY }, 25, now)).toBe(false);
  expect(supportCardDue({ ...regular, declined: true }, 25, now)).toBe(false);
  expect(supportCardDue({ ...regular, shownAt: now - 60 * DAY }, 25, now)).toBe(false);
  expect(supportCardDue({ ...regular, shownAt: now - 121 * DAY }, 25, now)).toBe(true);
  expect(supportCardDue({ ...regular, asks: [{ version: '1', at: now - 5 * DAY }] }, 25, now)).toBe(false);
});

test('supporters are told by the site label, whichever membership', () => {
  expect(supporterBadge(['Staff member', 'ScubaBoard Supporter'])).toBe('ScubaBoard Supporter');
  expect(supporterBadge(['ScubaBoard Business Sponsor'])).toBe('ScubaBoard Business Sponsor');
  expect(supporterBadge(['Divemaster'])).toBeUndefined();
  expect(supporterBadge(undefined)).toBeUndefined();
});
