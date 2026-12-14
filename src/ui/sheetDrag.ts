/** Where a sheet settles when let go. */
export type SheetStop = 'close' | 'short' | 'full';

/**
 * Where a sheet let go of at `visible` points tall, moving at `vy` points/s (down is positive), settles.
 * Below its short height: closes if pulled down a quarter of it or flicked down, else springs back.
 * Between short and full: a flick picks the direction, otherwise the nearer one.
 */
export function sheetRelease(visible: number, vy: number, short: number, full: number, expandable: boolean): SheetStop {
  'worklet';
  if (visible < short) {
    if (vy < -200) return 'short';
    return vy > 800 || short - visible > short / 4 ? 'close' : 'short';
  }
  if (!expandable || full - short < 1) return 'short';
  if (vy < -500) return 'full';
  if (vy > 500) return 'short';
  return visible - short > (full - short) / 2 ? 'full' : 'short';
}
