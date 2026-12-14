import { MIN_VISIBLE, release, ridingTop, sheetTop, snapTop } from '../sheet';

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

test('the half sheet keeps its room above the keyboard as the keyboard rises', () => {
  // Build 12: a 336pt keyboard on a 923pt screen left the half sheet at 45% height, behind the keyboard.
  const kbUp = { winH: 923, topInset: 54, kb: 336, gap: 8 };
  expect(kbUp.winH - kbUp.kb - sheetTop(kbUp, true, 0)).toBe(MIN_VISIBLE);
  // Mid-animation the top edge follows the keyboard (no snapping), and dragging offsets from the snap.
  expect(sheetTop({ ...kbUp, kb: 100 }, true, 0)).toBeCloseTo(923 * 0.45);
  expect(sheetTop(kbUp, true, 40)).toBe(923 - 336 - MIN_VISIBLE + 40);
  // Never above full, never below the bottom (opening from off screen).
  expect(sheetTop(kbUp, true, -2000)).toBe(62);
  expect(sheetTop(kbUp, true, 5000)).toBe(923);
});

test('closing with the keyboard up, the sheet rides down on it and is gone when it is', () => {
  // Sheet top at 250 over a 336pt keyboard on a 923pt screen.
  expect(ridingTop(923, 250, 336, 336)).toBe(250);
  expect(ridingTop(923, 250, 336, 168)).toBe(923 - (923 - 250) / 2);
  expect(ridingTop(923, 250, 336, 0)).toBe(923);
  // No keyboard at the start: no limit.
  expect(ridingTop(923, 250, 0, 0)).toBe(0);
});
