import { MIN_VISIBLE, release, snapTop } from '../sheet';

const g = { winH: 800, topInset: 40, kb: 0, gap: 8 };

test('snap tops', () => {
  expect(snapTop(false, g)).toBe(48);
  expect(snapTop(true, g)).toBe(360);
  // A tall keyboard pushes the half sheet up to keep its usable room, but never past full.
  expect(snapTop(true, { ...g, kb: 300 })).toBe(800 - 300 - MIN_VISIBLE);
  expect(snapTop(true, { ...g, kb: 700 })).toBe(48);
});

test('release picks the nearest snap after the fling', () => {
  expect(release(360, 0, g, true)).toBe('half');
  expect(release(300, -1500, g, true)).toBe('full');
  expect(release(450, 0, g, true)).toBe('half');
  expect(release(450, 1500, g, true)).toBe('close');
  expect(release(620, 0, g, true)).toBe('close');
  // Full-only sheets go back up or close.
  expect(release(360, 0, g, false)).toBe('full');
  expect(release(500, 0, g, false)).toBe('close');
});
