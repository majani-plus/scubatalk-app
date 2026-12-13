import { clearFilter, filterChips, NO_FILTERS, parseDay, presetDay, resolveDates, threadOnly } from '../filters';

const now = new Date(2026, 2, 31, 12); // 31 March 2026, local

test('presets count back from now', () => {
  expect(presetDay('day', now)).toBe('2026-03-30');
  expect(presetDay('week', now)).toBe('2026-03-24');
  expect(presetDay('year', now)).toBe('2025-03-31');
  // 31 March minus a month rolls over like the platform's Date does.
  expect(presetDay('month', now)).toBe('2026-03-03');
});

test('parseDay takes real past days only', () => {
  expect(parseDay(' 2024-6-3 ', now)).toBe('2024-06-03');
  expect(parseDay('2024-02-30', now)).toBeUndefined();
  expect(parseDay('2027-01-01', now)).toBeUndefined();
  expect(parseDay('June 3', now)).toBeUndefined();
});

test('resolveDates fixes presets and clears "any"', () => {
  expect(resolveDates({ ...NO_FILTERS, date: 'week' }, now).newerThan).toBe('2026-03-24');
  expect(resolveDates({ ...NO_FILTERS, newerThan: '2020-01-01' }, now).newerThan).toBeUndefined();
  expect(resolveDates({ ...NO_FILTERS, date: 'custom', newerThan: '2020-01-01' }, now).newerThan).toBe('2020-01-01');
});

test('chips list applied filters and each one clears', () => {
  const f = {
    ...NO_FILTERS,
    date: 'custom' as const,
    newerThan: '2024-01-02',
    prefixes: [
      { id: 3, title: 'For Sale' },
      { id: 4, title: 'Wanted' },
    ],
    forum: { id: 9, title: 'Basic Scuba' },
    minReplies: 5,
    order: 'replies' as const,
  };
  expect(threadOnly(f)).toBe(true);
  const chips = filterChips(f);
  expect(chips.map((c) => c.key)).toEqual(['date', 'forum', 'prefix:3', 'prefix:4', 'minReplies', 'order']);
  expect(chips[0]!.label).toBe('Since 2024-01-02');
  let g = f as typeof NO_FILTERS;
  for (const c of chips) g = clearFilter(g, c.key);
  expect(g).toEqual({ ...NO_FILTERS, newerThan: undefined, type: undefined, forum: undefined });
  expect(filterChips(g)).toEqual([]);
  expect(threadOnly(g)).toBe(false);
});
