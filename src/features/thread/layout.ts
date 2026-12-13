import type { Post } from 'scubatalk-client';

/** What the thread list needs from a loaded page. */
export type PageLike = { page: number; totalPages: number; items: Post[] };

export type Row =
  /** `collapsed`: the first post as a short preview, above a gap. */
  | { kind: 'post'; post: Post; collapsed?: boolean }
  /** The first post is still loading (keeps the gap and posts at stable list indexes). */
  | { kind: 'op-loading' }
  /** Posts between the first post and the reader's place, not shown yet. `count` 0: unknown. */
  | { kind: 'gap'; count: number }
  | { kind: 'divider' };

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
}: {
  pages: readonly PageLike[];
  /** The first post, when it's not in the loaded pages (fetched on its own). */
  op?: Post;
  cut?: number;
  /** Show the first post as a preview even with no gap (the reader came for a later post). */
  collapseOp?: boolean;
}): { rows: Row[]; hidden: number; op?: Post } {
  const first = pages[0];
  if (!first) return { rows: [], hidden: 0 };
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
    if (post.unread && i > 0 && !shown[i - 1].unread) rows.push({ kind: 'divider' });
    rows.push({ kind: 'post', post });
  });
  return { rows, hidden, op: opPost };
}

/** Reading progress, 0–1, for the post at the top of the screen (`atEnd`: the last post is in view). */
export function progress(position: number | undefined, total: number | undefined, atEnd: boolean): number {
  if (atEnd) return 1;
  if (!position || !total) return 0;
  return Math.max(0, Math.min(1, position / total));
}

export const rowKey = (r: Row) => (r.kind === 'post' ? String(r.post.id) : r.kind);
