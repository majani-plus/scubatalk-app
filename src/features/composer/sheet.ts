/**
 * Geometry of the composer sheet: where its top edge sits, in points from the top of the area it's
 * drawn in (`winH`: that area's height). Worklets (run on the UI thread).
 */
export type SheetGeo = { winH: number; topInset: number; kb: number; gap: number };

/**
 * Room the half sheet keeps above the keyboard: handle and header (~96), four lines of text (~120),
 * toolbar (~60), and a little for a quote chip. The sheet ends at the keyboard, so all of it is visible.
 */
export const MIN_VISIBLE = 320;

/** Top edge for a snap. Full sits under the status bar; half leaves the upper ~45% of the screen showing, rising with the keyboard to keep `MIN_VISIBLE`. */
export function snapTop(half: boolean, g: SheetGeo): number {
  'worklet';
  const full = g.topInset + g.gap;
  return half ? Math.max(full, Math.min(g.winH * 0.45, g.winH - g.kb - MIN_VISIBLE)) : full;
}

/** Where the top edge is now: the snap plus the drag offset, never above full or below the bottom. */
export function sheetTop(g: SheetGeo, half: boolean, drag: number): number {
  'worklet';
  return Math.min(g.winH, Math.max(snapTop(false, g), snapTop(half, g) + drag));
}

/** Where a drag lands: the nearest snap to where the fling would carry it (0.15 s of velocity). */
export function release(top: number, vy: number, g: SheetGeo, canHalf: boolean): 'full' | 'half' | 'close' {
  'worklet';
  const to = top + vy * 0.15;
  const stops: ['full' | 'half' | 'close', number][] = [
    ['full', snapTop(false, g)],
    ...(canHalf ? [['half', snapTop(true, g)] as ['half', number]] : []),
    ['close', g.winH],
  ];
  let best = stops[0];
  for (const s of stops) if (Math.abs(s[1] - to) < Math.abs(best[1] - to)) best = s;
  return best[0];
}
