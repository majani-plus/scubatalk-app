import type { Ad } from 'scubatalk-sdk';
import { isSite } from '@/lib/sitePage';

/** One ad card in a list, between the site's items. */
export type AdSlot = { adKey: string; ads: Ad[] };
export const isAdSlot = (x: object): x is AdSlot => 'adKey' in x;

/** Skyscrapers sit in the site's side columns; everything else is a banner. */
export const isTall = (a: Ad) => (a.width && a.height ? a.height > a.width : /side(bar|nav)/.test(a.position));

/**
 * ScubaBoard's "Go Red" ads for its memberships. A link to ScubaBoard alone doesn't make an ad its own: advertisers
 * link to their forums there too.
 */
export const sellsUpgrade = (a: Ad) => isSite(a.url) && /\/account\/upgrades/.test(a.url);

/** Tall ads shown together: one row. */
const TALL_SHOWN = 2;

/**
 * Where a page's ads go. `first`: one banner near the top. `end`: after the page's content, the other
 * banners, then the tall ads. Advertisers come before "Go Red", and of a page's "Go Red" ads only the first shows. A
 * tall one never takes turns with paying advertisers: it only fills a tall place left free.
 */
export function placeAds(ads: readonly Ad[] = []): { first: Ad[]; end: Ad[] } {
  const seen = new Set<string>();
  const shown = ads.filter((a) => {
    const key = sellsUpgrade(a) ? a.url : a.imageUrl;
    return !seen.has(key) && !!seen.add(key);
  });
  const advertisersFirst = [...shown.filter((a) => !sellsUpgrade(a)), ...shown.filter(sellsUpgrade)];
  const banners = advertisersFirst.filter((a) => !isTall(a));
  const tall = advertisersFirst.filter(isTall);
  const paidTall = tall.filter((a) => !sellsUpgrade(a));
  return {
    first: banners.slice(0, 1),
    end: [...banners.slice(1), ...(paidTall.length < TALL_SHOWN ? tall.slice(0, TALL_SHOWN) : paidTall)],
  };
}

/** Different every launch, so no advertiser always has the first turn. */
const LAUNCH = Math.floor(Math.random() * 1000);

/**
 * With more tall ads than fit in one row, each page shows the next ones in turn, so all get the same share. `turn`
 * is the page: the same page keeps its ads while it's on screen.
 */
export function takeTurns(ads: readonly Ad[], turn: number): Ad[] {
  const tall = ads.filter(isTall);
  if (tall.length <= TALL_SHOWN) return [...ads];
  const first = (turn * TALL_SHOWN) % tall.length;
  const row = Array.from({ length: TALL_SHOWN }, (_, i) => tall[(first + i) % tall.length]);
  return [...ads.filter((a) => !isTall(a)), ...row];
}
export const turnOf = (page: number) => LAUNCH + page;

/** Rows before a list's banner. */
const BEFORE_BANNER = 3;

/** A page of rows with its ads: the banner after the third row, the rest after the last. No rows, no ads. */
export function withAds<T>(
  rows: readonly T[],
  ads: readonly Ad[] | undefined,
  key: string,
  page: number,
): (T | AdSlot)[] {
  if (!rows.length) return [];
  const { first, end } = placeAds(ads);
  const out: (T | AdSlot)[] = [...rows];
  if (end.length) out.push({ adKey: `ad-end-${key}`, ads: takeTurns(end, turnOf(page)) });
  if (first.length)
    out.splice(Math.min(BEFORE_BANNER, rows.length), 0, {
      adKey: `ad-${key}`,
      ads: first,
    });
  return out;
}

/**
 * The size to draw an ad at in a card `room` wide: whole and in proportion, never cropped. Banners fill the card;
 * the rest keep their real size, shrunk only when the phone is too narrow (two tall ads share the row).
 */
export function adSize(natural: { width: number; height: number }, room: number, tallCount: number, gap: number) {
  const ratio = natural.width / natural.height;
  const fills = ratio >= 2.5 && natural.width * 1.2 >= room;
  const max = ratio < 1 && tallCount > 1 ? (room - gap) / 2 : room;
  const width = Math.floor(fills ? room : Math.min(natural.width, max));
  return { width, height: Math.round(width / ratio) };
}
