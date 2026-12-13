import { bannerShift, cropSpace, dragPercent, startCrop, uploadResize } from '../crop';

test('avatar crop space: short side 96, offsets along the long side', () => {
  expect(cropSpace(1200, 800)).toEqual({ w: 144, h: 96, maxX: 48, maxY: 0 });
  expect(cropSpace(500, 500)).toEqual({ w: 96, h: 96, maxX: 0, maxY: 0 });
  expect(startCrop(800, 1200)).toEqual({ x: 0, y: 24 });
  // The saved crop is kept, inside the image.
  expect(startCrop(1200, 800, 96, { x: 10, y: 5 })).toEqual({ x: 10, y: 0 });
  expect(startCrop(1200, 800, 96, { x: 90, y: 0 })).toEqual({ x: 48, y: 0 });
  expect(cropSpace(1200, 800, 192).maxX).toBe(96);
});

test('uploads shrink to 1024 px (avatar, long side) or 2048 px wide (banner)', () => {
  expect(uploadResize('avatar', 4000, 3000)).toEqual({ width: 1024 });
  expect(uploadResize('avatar', 3000, 4000)).toEqual({ height: 1024 });
  expect(uploadResize('avatar', 800, 600)).toBeUndefined();
  expect(uploadResize('banner', 3000, 6000)).toEqual({ width: 2048 });
  expect(uploadResize('banner', 2048, 600)).toBeUndefined();
});

test('banner focus moves the image and follows drags', () => {
  expect(bannerShift(50, 300, 100)).toBe(-100);
  expect(bannerShift(50, 80, 100)).toBe(-0);
  expect(dragPercent(50, 100, 300, 100)).toBe(0);
  expect(dragPercent(50, -50, 300, 100)).toBe(75);
  expect(dragPercent(50, -500, 300, 100)).toBe(100);
  expect(dragPercent(30, 40, 90, 100)).toBe(30);
});
