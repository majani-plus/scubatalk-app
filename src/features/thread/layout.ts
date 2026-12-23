import type { Ad, Post } from 'scubatalk-sdk';
import { placeAds, takeTurns, turnOf } from '@/features/ads/placement';

/** What the thread list needs from a loaded page. */
export type PageLike = { page: number; totalPages: number; items: Post[]; ads?: Ad[] };

export type Row =
  /** `collapsed`: the first post as a short preview, above a gap. */
  | { kind: 'post'; post: Post; collapsed?: boolean }
  /** The first post is still loading (keeps the gap and posts at stable list indexes). */
  | { kind: 'op-loading' }
  /** Posts between the first post and the reader's place, not shown yet. `count` 0: unknown. */
  | { kind: 'gap'; count: number }
  | { kind: 'divider' }
  /** ScubaBoard's banner from site page `page`. */
  | { kind: 'ad'; page: number; ads: Ad[] };

/**
 * Posts per site page, from a full (not last) loaded page. ScubaBoard pages are 10 posts today; some
 * forums repeat post #1 on later pages, which doesn't count.
 */
export function postsPerPage(pages: readonly PageLike[]): number | undefined {
  const full = pages.find((pg) => pg.page < pg.totalPages);
  return full?.items.filter((p) => full.page === 1 || p.position !== 1).length || undefined;
}

/**
 * Posts in the thread: exact once the last page is loaded (its highest "#n"), else pages × page size.
 */
export function threadTotal(pages: readonly PageLike[]): { n: number; exact: boolean } | undefined {
  const last = pages.at(-1);
  if (!last) return undefined;
  if (last.page >= last.totalPages) {
    const n = Math.max(0, ...last.items.map((p) => p.position ?? 0));
    if (n) return { n, exact: true };
  }
  const per = postsPerPage(pages);
  return per ? { n: per * last.totalPages, exact: false } : undefined;
}

/**
 * The list: the first post, a gap row for posts not shown between it and the reader, then the posts.
 * `cut`: the post the reader landed on (first unread, or a linked post); earlier posts on its page wait
 * behind the gap row, so the thread opens at that post with no scrolling. `hasEarlierPages`: there are
 * site pages before the first loaded one.
 */
export function threadRows({
  pages,
  op,
  cut,
  collapseOp,
  newFirst,
}: {
  pages: readonly PageLike[];
  /** The first post, when it's not in the loaded pages (fetched on its own). */
  op?: Post;
  cut?: number;
  /** Show the first post as a preview even with no gap (the reader came for a later post). */
  collapseOp?: boolean;
  /** The list starts at the first unread post: put "New since your last visit" above it too. */
  newFirst?: boolean;
}): {
  rows: Row[];
  hidden: number;
  op?: Post;
  /** Ads for the end of the thread, once its last page is loaded. */
  endAds: Ad[];
} {
  const first = pages[0];
  if (!first) return { rows: [], hidden: 0, endAds: [] };
  const seen = new Set<number>();
  const posts = pages.flatMap((pg) => pg.items).filter((x) => !seen.has(x.id) && !!seen.add(x.id));
  const opPost = posts.find((p) => p.position === 1) ?? op;
  const rest = posts.filter((p) => p.id !== opPost?.id);
  const hidden = Math.max(0, cut ? rest.findIndex((p) => p.id === cut) : 0);
  const shown = rest.slice(hidden);

  // Posts between #1 and the first one shown.
  const per = postsPerPage(pages);
  const earlier =
    first.page === 1 ? hidden : per ? (first.page - 1) * per - 1 + hidden : Math.max(0, (shown[0]?.position ?? 2) - 2);
  const gap = earlier > 0 || first.page > 1;

  const rows: Row[] = [];
  // The first post in full when reading from the top, or when it's the post the reader came for.
  const collapsed = gap || (!!collapseOp && cut !== opPost?.id);
  rows.push(opPost ? { kind: 'post', post: opPost, collapsed } : { kind: 'op-loading' });
  if (gap) rows.push({ kind: 'gap', count: earlier });
  shown.forEach((post, i) => {
    // "New since your last visit" only where read posts are followed by unread ones.
    if (post.unread && (i > 0 ? !shown[i - 1].unread : !!newFirst)) rows.push({ kind: 'divider' });
    rows.push({ kind: 'post', post });
  });

  // Each site page's banner goes after the first of its posts shown in full, but never as the last row: the
  // screen reads "at the end" from the last row being a post. Then it joins the ads after the thread.
  const last = pages[pages.length - 1];
  const ended = last.page >= last.totalPages;
  const endAds = ended ? takeTurns(placeAds(last.ads).end, turnOf(opPost?.id ?? 0)) : [];
  for (const pg of pages) {
    const banner = placeAds(pg.ads).first;
    if (!banner.length) continue;
    const ids = new Set(pg.items.map((p) => p.id));
    // Pages after the first may repeat post #1.
    const at = rows.findIndex(
      (r) => r.kind === 'post' && !r.collapsed && ids.has(r.post.id) && (pg.page === 1 || r.post.id !== opPost?.id),
    );
    if (at >= 0 && at < rows.length - 1) rows.splice(at + 1, 0, { kind: 'ad', page: pg.page, ads: banner });
    else if (at >= 0 && ended && pg === last) endAds.unshift(...banner);
  }
  return { rows, hidden, op: opPost, endAds };
}

/**
 * Where each list row sits (content y of its top edge; `starts` has one extra entry, the end of the last
 * row) and which stretch of the thread it covers, in posts: post #p covers p-1 to p; the first post's
 * preview, the gap row and dividers cover nothing. Rows not measured yet count as the average height.
 */
export type ProgressMap = { starts: number[]; lo: number[]; hi: number[]; total: number };

export function progressMap(
  rows: readonly Row[],
  heights: ReadonlyMap<string, number>,
  top: number,
  gap: number,
  total: number,
): ProgressMap {
  const known = [...heights.values()];
  const avg = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 0;
  const firstShown = rows.find((r) => r.kind === 'post' && !r.collapsed);
  let at = firstShown?.kind === 'post' ? Math.max(0, (firstShown.post.position ?? 1) - 1) : 0;
  let y = top;
  const m: ProgressMap = { starts: [], lo: [], hi: [], total };
  for (const r of rows) {
    m.starts.push(y);
    m.lo.push(at);
    if (r.kind === 'post' && !r.collapsed && r.post.position) at = Math.max(at, r.post.position);
    m.hi.push(at);
    y += (heights.get(rowKey(r)) ?? avg) + gap;
  }
  m.starts.push(y - (rows.length ? gap : 0));
  return m;
}

/**
 * Reading progress, 0–1, continuous with scrolling: how far a reading line has got through the posts.
 * The line runs from the top of the screen (scrolled to the top) to the bottom (scrolled to the end),
 * so the last post is fully read at the bottom: 1 once the thread's last post is loaded. Inside a
 * post it moves with every point scrolled, by the share of that post passed (not in post steps), and
 * it agrees with the "#n of N" pill. Worklet: runs on every scroll frame.
 */
export function readingProgress(y: number, viewH: number, contentH: number, m: ProgressMap): number {
  'worklet';
  const n = m.lo.length;
  if (!n || !m.total) return 0;
  const room = contentH - viewH;
  const f = room > 0 ? Math.max(0, Math.min(1, y / room)) : 1;
  const line = Math.max(0, y) + f * viewH;
  let i = 0;
  while (i < n - 1 && m.starts[i + 1] <= line) i++;
  const s = m.starts[i];
  const e = m.starts[i + 1];
  const frac = e > s ? Math.max(0, Math.min(1, (line - s) / (e - s))) : 1;
  return Math.max(0, Math.min(1, (m.lo[i] + frac * (m.hi[i] - m.lo[i])) / m.total));
}

/**
 * Where a thread opens when the reader didn't ask for a post or page (feed, forum list, watched): always
 * at the top, post #1 first, then the gap row, then:
 * - partly read: from the first unread post (`unread`, the site's /unread redirect names it). A
 *   one-page thread shows all its posts instead (`cut` false), with the divider above the first unread;
 * - never opened (the site sends you to an unread #1) or fully read: the last page (`last`).
 */
export function openingPlan(
  pg: PageLike & { focusPostId?: number },
): { kind: 'unread'; firstUnread: number; cut: boolean } | { kind: 'last' } {
  const focus = pg.items.find((p) => p.id === pg.focusPostId) ?? pg.items.find((p) => p.unread && p.position !== 1);
  const neverOpened = !!pg.items.find((p) => p.position === 1)?.unread;
  return focus?.unread && focus.position !== 1 && !neverOpened
    ? { kind: 'unread', firstUnread: focus.id, cut: pg.totalPages > 1 }
    : { kind: 'last' };
}

/** A last page with fewer than 3 posts of its own gets the page before it too (loaded after it, never alongside). */
export function wantsPageBefore(pg: PageLike): boolean {
  return pg.page > 1 && pg.page >= pg.totalPages && pg.items.filter((p) => p.position !== 1).length < 3;
}

/**
 * The outline of a pill `w` × `h` (stroke `sw` drawn inside it) as an SVG path that starts at the top
 * centre and runs clockwise, and its length: a progress stroke dashes along it from the start.
 */
export function pillPath(w: number, h: number, sw: number): { d: string; length: number } {
  const x0 = sw / 2;
  const y0 = sw / 2;
  const x1 = w - sw / 2;
  const y1 = h - sw / 2;
  const r = Math.max(0, Math.min((y1 - y0) / 2, (x1 - x0) / 2));
  const straight = Math.max(0, x1 - x0 - 2 * r);
  const d = [
    `M ${w / 2} ${y0}`,
    `L ${x1 - r} ${y0}`,
    `A ${r} ${r} 0 0 1 ${x1 - r} ${y1}`,
    `L ${x0 + r} ${y1}`,
    `A ${r} ${r} 0 0 1 ${x0 + r} ${y0}`,
    'Z',
  ].join(' ');
  return { d, length: 2 * straight + 2 * Math.PI * r };
}

/** Most pages a quote tap loads, one after another, to reach the quoted post above the loaded ones. */
export const QUOTE_MAX_PAGES = 8;

/**
 * What a tap on a quote of a post that isn't in the list does, once the site says where that post
 * is (`at`: its thread and page). `load`: fetch `pages` earlier pages, one at a time, then scroll to
 * it. `jump`: too far back (or it should be loaded but isn't): reopen this screen at the post, with
 * the gap row above it. `other`: it's in another thread (a quote from elsewhere): open that thread.
 */
export function quotePlan(
  at: { thread: number; page: number },
  threadId: number,
  firstPage: number,
): { kind: 'load'; pages: number } | { kind: 'jump' } | { kind: 'other' } {
  if (at.thread !== threadId) return { kind: 'other' };
  const pages = firstPage - at.page;
  return pages > 0 && pages <= QUOTE_MAX_PAGES ? { kind: 'load', pages } : { kind: 'jump' };
}

export const rowKey = (r: Row) => (r.kind === 'post' ? String(r.post.id) : r.kind === 'ad' ? `ad-${r.page}` : r.kind);

/**
 * A " · " line that wraps only after a separator: each part stays whole ("842 views", "30 Oct") and no
 * line starts with the dot (non-breaking spaces everywhere else).
 */
export function metaLine(parts: readonly (string | false | undefined)[]): string {
  return parts
    .filter((p): p is string => !!p)
    .map((p) => p.replace(/ /g, '\u00a0'))
    .join('\u00a0· ');
}
