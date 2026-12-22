import { type ReviewMoment, type ReviewState, reviewEligible } from '../eligibility';

const DAY = 86_400_000;
const now = 1_000 * DAY;
const state: ReviewState = { firstLaunch: now - 7 * DAY, activeDays: 5, engagements: 10, asks: [] };
const moment: ReviewMoment = { now, version: '1.2.0', signedIn: true, troubled: false, offline: false };
const ok = (s: Partial<ReviewState> = {}, m: Partial<ReviewMoment> = {}) =>
  reviewEligible({ ...state, ...s }, { ...moment, ...m });

test('eligible at the thresholds', () => {
  expect(ok()).toBe(true);
});

test('needs a week, 5 active days and 10 engagements', () => {
  expect(ok({ firstLaunch: now - 7 * DAY + 1 })).toBe(false);
  expect(ok({ activeDays: 4 })).toBe(false);
  expect(ok({ engagements: 9 })).toBe(false);
});

test('only signed in, online, and after a launch without errors', () => {
  expect(ok({}, { signedIn: false })).toBe(false);
  expect(ok({}, { offline: true })).toBe(false);
  expect(ok({}, { troubled: true })).toBe(false);
});

test('once per version, 90 days apart, at most 3 a year', () => {
  expect(ok({ asks: [{ version: '1.2.0', at: now - 200 * DAY }] })).toBe(false);
  expect(ok({ asks: [{ version: '1.1.0', at: now - 90 * DAY + 1 }] })).toBe(false);
  expect(ok({ asks: [{ version: '1.1.0', at: now - 90 * DAY }] })).toBe(true);
  const three = [300, 200, 100].map((d, i) => ({ version: `1.0.${i}`, at: now - d * DAY }));
  expect(ok({ asks: three })).toBe(false);
  expect(ok({ asks: [{ version: '0.9', at: now - 365 * DAY }, ...three.slice(1)] })).toBe(true);
});

test('not within 30 days of reporting a problem', () => {
  expect(ok({ problemAt: now - 30 * DAY + 1 })).toBe(false);
  expect(ok({ problemAt: now - 30 * DAY })).toBe(true);
});
