import { ago, count } from '../format';

test('ago and count', () => {
  const now = 1_800_000_000_000;
  expect(ago(now / 1000 - 30, now)).toBe('now');
  expect(ago(now / 1000 - 240, now)).toBe('4m');
  expect(ago(now / 1000 - 7200, now)).toBe('2h');
  expect(ago(now / 1000 - 3 * 86400, now)).toBe('3d');
  expect(ago(undefined, now)).toBe('');
  expect(count(1234)).toBe('1,234');
  expect(count(12_345)).toBe('12.3K');
});
