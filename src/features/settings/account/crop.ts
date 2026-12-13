/**
 * The site's avatar cropper works on the image scaled so its short side is this many pixels (`data-size="96"`
 * on /account/avatar; `account.avatar().size` reports it); `avatar_crop_x/y` are offsets in that space. Seen in
 * the markup and the SDK mock only: if crops land off on the live site, this is the number to check.
 */
export const CROP_BOX = 96;

/** Uploads are re-encoded as JPEG no bigger than this: avatars on their long side, banners in width. */
export const MAX_UPLOAD = { avatar: 1024, banner: 2048 } as const;

/** The resize that brings a `w`×`h` photo within its limit, or undefined when it already fits. */
export function uploadResize(kind: keyof typeof MAX_UPLOAD, w: number, h: number) {
  const max = MAX_UPLOAD[kind];
  if (kind === 'banner' || w >= h) return w > max ? { width: max } : undefined;
  return h > max ? { height: max } : undefined;
}

export const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

/** The crop space for an image of `w`×`h`: its scaled size and the largest offsets. */
export function cropSpace(w: number, h: number, box = CROP_BOX) {
  const s = box / Math.min(w, h);
  return { w: w * s, h: h * s, maxX: Math.max(0, w * s - box), maxY: Math.max(0, h * s - box) };
}

/** Where the crop starts: the saved one (kept inside the image), or centred like the site does for an upload. */
export function startCrop(w: number, h: number, box = CROP_BOX, saved?: { x: number; y: number }) {
  const c = cropSpace(w, h, box);
  return saved
    ? { x: clamp(saved.x, 0, c.maxX), y: clamp(saved.y, 0, c.maxY) }
    : { x: Math.round(c.maxX / 2), y: Math.round(c.maxY / 2) };
}

/** Banner: how far the image moves up in a frame, for a focus `pct` (0 top, 100 bottom). */
export const bannerShift = (pct: number, imageH: number, frameH: number) => {
  'worklet';
  return -Math.max(0, imageH - frameH) * (pct / 100);
};

/** Banner: the focus after dragging `dy` points from `startPct`. Dragging down shows more of the top. */
export const dragPercent = (startPct: number, dy: number, imageH: number, frameH: number) => {
  'worklet';
  const range = imageH - frameH;
  return range > 0 ? clamp(startPct - (dy / range) * 100, 0, 100) : startPct;
};
