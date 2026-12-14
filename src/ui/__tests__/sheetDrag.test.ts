import { sheetRelease } from '../sheetDrag';

test('a sheet closes, rests short or expands depending on where and how it is let go', () => {
  // Pulled below its short height (400): a little springs back, far or flicked down closes, flicked up stays.
  expect(sheetRelease(350, 0, 400, 800, true)).toBe('short');
  expect(sheetRelease(280, 0, 400, 800, true)).toBe('close');
  expect(sheetRelease(380, 1200, 400, 800, true)).toBe('close');
  expect(sheetRelease(100, -500, 400, 800, true)).toBe('short');
  // Between short and full: nearer wins, a flick picks the direction.
  expect(sheetRelease(700, 0, 400, 800, true)).toBe('full');
  expect(sheetRelease(500, 0, 400, 800, true)).toBe('short');
  expect(sheetRelease(450, -900, 400, 800, true)).toBe('full');
  expect(sheetRelease(750, 900, 400, 800, true)).toBe('short');
  // A fast upward flick from medium (1454 of a 2261 sheet) that only travelled a little goes full.
  expect(sheetRelease(1454 + 20, -1500, 1454, 2261, true)).toBe('full');
  expect(sheetRelease(1454, -1500, 1454, 2261, true)).toBe('full');
  // A sheet that can't expand always rests short.
  expect(sheetRelease(700, -900, 400, 800, false)).toBe('short');
});
