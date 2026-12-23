import { threadSeen } from '@/features/push/unread';
import { useIsFocused } from 'expo-router';
import { type InfiniteData, keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ForumFilters, Post, ThreadSummary } from 'scubatalk-sdk';
import { useState } from 'react';
import { openingPlan } from '@/features/thread/layout';
import { db } from './client';
import { queryClient } from './query';

/**
 * Screens stay mounted in tab and stack history; only the focused one may fetch, so the app never
 * fans out requests (the SDK paces them anyway).
 */
const useFocusGate = () => useIsFocused();

export function useForumList() {
  const enabled = useFocusGate();
  // The forum tree barely changes; unread dots refresh on pull or after ten minutes.
  return useQuery({
    queryKey: ['forums'],
    queryFn: ({ signal }) => db.forums.index({ signal }),
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useForum(id: number, page = 1, filters: ForumFilters = {}) {
  const enabled = useFocusGate();
  return useQuery({
    queryKey: ['forum', id, page, filters],
    queryFn: ({ signal }) => db.forums.get(id, { page, ...filters, signal }),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useWatchedThreads(loggedIn: boolean) {
  const enabled = useFocusGate() && loggedIn;
  return useQuery({
    queryKey: ['watched'],
    queryFn: ({ signal }) => db.threads.watched({ signal }),
    enabled,
  });
}

/** Forums you watch (the forum page itself doesn't say). Separate from ['watched'], the persisted threads list. */
export function useWatchedForums(loggedIn: boolean) {
  const enabled = useFocusGate() && loggedIn;
  return useQuery({
    queryKey: ['watched-forums'],
    queryFn: ({ signal }) => db.forums.watched({ signal }),
    enabled,
    staleTime: 10 * 60_000,
  });
}

export type ThreadStart = { unread?: boolean; page?: number; post?: number };
type ThreadPageResult = Awaited<ReturnType<typeof db.threads.get>> & {
  focusPostId?: number;
  /** How a plain opening chose this page (see `openingPlan`): the first unread post, or the last page. */
  opening?: 'unread' | 'last';
};

/**
 * A plain opening (no post or page asked for): the site's /unread redirect says where the reader got
 * to; partly read opens there, anything else at the last page (a second request, after the first).
 */
async function openThread(id: number, signal?: AbortSignal): Promise<ThreadPageResult> {
  const pg = db.loggedIn ? await db.threads.unread(id, { signal }) : await db.threads.get(id, { signal });
  const plan = openingPlan(pg);
  if (plan.kind === 'unread') return { ...pg, focusPostId: plan.firstUnread, opening: 'unread' };
  const last = pg.page >= pg.totalPages ? pg : await db.threads.get(pg.id, { page: pg.totalPages, signal });
  return { ...last, focusPostId: undefined, opening: 'last' };
}
type ThreadData = InfiniteData<ThreadPageResult>;

/**
 * A thread as pages loaded in both directions. The first load opens where the reader should land:
 * a specific post, a page, or (a plain opening) the first unread post or the last page.
 */
export function useThread(id: number, start: ThreadStart) {
  const enabled = useFocusGate() && (id > 0 || !!start.post);
  // Data fetched since this screen opened is the reader's place; anything older (another visit, the
  // persisted cache) resolves `start` again, so reopening an unread thread lands on its new posts.
  const [openedAt] = useState(Date.now);
  return useInfiniteQuery({
    queryKey: threadKey(id, start),
    enabled,
    initialPageParam: null as { thread: number; page: number } | null,
    queryFn: async ({ pageParam, signal, queryKey }): Promise<ThreadPageResult> => {
      // A refetch (stale on focus, after a reply) restarts at the first page. Reload the page the reader
      // already has, not wherever `start` resolves now: the first unread post moves as you read.
      const state = pageParam ? undefined : queryClient.getQueryState<ThreadData>(queryKey);
      const had = state && state.dataUpdatedAt >= openedAt ? state.data?.pages[0] : undefined;
      const at = pageParam ?? (had && { thread: had.id, page: had.page });
      const page: ThreadPageResult = at
        ? {
            ...(await db.threads.get(at.thread, { page: at.page, signal })),
            // Kept from whichever page carried them (earlier pages may have been loaded above it since).
            focusPostId: had && state?.data?.pages.find((x) => x.focusPostId)?.focusPostId,
            opening: had && state?.data?.pages.find((x) => x.opening)?.opening,
          }
        : start.post
          ? await db.posts.get(start.post, { signal })
          : start.page
            ? await db.threads.get(id, { page: start.page, signal })
            : await openThread(id, signal);
      // Reading a thread's last page clears its unread state on the site; mirror that in cached lists.
      if (page.page >= page.totalPages) markReadInCache(page.id, ['forum', 'feed', 'watched']);
      void threadSeen(page);
      return page;
    },
    // Thread id comes from the loaded page, so post links (no thread id yet) page correctly too.
    getNextPageParam: (last) => (last.page < last.totalPages ? { thread: last.id, page: last.page + 1 } : undefined),
    getPreviousPageParam: (first) => (first.page > 1 ? { thread: first.id, page: first.page - 1 } : undefined),
    staleTime: 30_000,
  });
}

/** The `useThread` query key. */
export const threadKey = (id: number, start: ThreadStart) => ['thread', id, start] as const;

/**
 * Load the pages from `fromPage` up to (not including) the first loaded one into a `useThread` query,
 * one request after another, then add them all at once: the list changes in one step, not per page.
 * `beforeAdd` runs once they're all in, just before they're added. Returns false (nothing added) if
 * the query moved on meanwhile.
 */
export async function prependThreadPages(
  key: ReturnType<typeof threadKey>,
  threadId: number,
  fromPage: number,
  beforeAdd?: () => Promise<void>,
): Promise<boolean> {
  const firstPage = queryClient.getQueryData<ThreadData>(key)?.pages[0]?.page;
  if (!firstPage || fromPage >= firstPage) return false;
  const got: ThreadPageResult[] = [];
  for (let n = fromPage; n < firstPage; n++) got.push(await db.threads.get(threadId, { page: n }));
  await beforeAdd?.();
  let added = false;
  queryClient.setQueryData<ThreadData>(key, (d) => {
    if (!d || d.pages[0]?.page !== firstPage) return d;
    added = true;
    return {
      pages: [...got, ...d.pages],
      pageParams: [...got.map((pg) => ({ thread: pg.id, page: pg.page })), ...d.pageParams],
    };
  });
  return added;
}

/** Which thread and page hold a post: one request (the site's post link lands on its page). Cached. */
export function fetchPostPage(postId: number): Promise<{ thread: number; page: number }> {
  return queryClient.fetchQuery({
    queryKey: ['postPage', postId],
    queryFn: async ({ signal }) => {
      const pg = await db.posts.get(postId, { signal });
      return { thread: pg.id, page: pg.page };
    },
    staleTime: 10 * 60_000,
  });
}

/**
 * A thread's first post, for threads opened past page 1 (page 1 isn't loaded, and ScubaBoard doesn't
 * repeat post #1 on later pages). One request, once the reader's page is in. Kept as thread data
 * (`pages`) under the 'thread' key, so post patches (reactions, bookmarks) and `invalidateThread` reach it.
 */
export function useThreadOp(threadId: number, enabled: boolean) {
  const focused = useFocusGate();
  return useQuery({
    queryKey: ['thread', threadId, 'op'],
    enabled: focused && enabled && threadId > 0,
    queryFn: async ({ signal }): Promise<ThreadData> => {
      const page: ThreadPageResult = await db.threads.get(threadId, { signal });
      return { pages: [{ ...page, items: page.items.filter((p) => p.position === 1) }], pageParams: [null] };
    },
    select: (d) => d.pages[0]?.items[0],
    staleTime: 10 * 60_000,
  });
}

/**
 * Change cached data in place. Keeps each query's fetch time, so a patch doesn't make stale data look
 * fresh (it still refetches when due). `fn` returns its input unchanged to skip a query.
 */
function patchCache(prefixes: string[], fn: (data: unknown) => unknown) {
  for (const q of queryClient.getQueryCache().getAll()) {
    if (!prefixes.includes(String(q.queryKey[0]))) continue;
    const next = fn(q.state.data);
    if (next === q.state.data) continue;
    const invalidated = q.state.isInvalidated;
    queryClient.setQueryData(q.queryKey, next, { updatedAt: q.state.dataUpdatedAt });
    // setQueryData counts as fresh data and drops a pending invalidation: keep it.
    if (invalidated) q.invalidate();
  }
}

/**
 * Change one thread's loaded pages, without refetching (a refetch reloads every page). Thread keys hold
 * the route id, which is 0 for threads opened from a post link, so match by the pages' thread id.
 */
export function patchThread(threadId: number, fn: (page: ThreadPageResult) => ThreadPageResult) {
  patchCache(['thread'], (data) => {
    const d = data as ThreadData | undefined;
    return d?.pages?.some((pg) => pg.id === threadId)
      ? { ...d, pages: d.pages.map((pg) => (pg.id === threadId ? fn(pg) : pg)) }
      : data;
  });
}

/** Change one post in every loaded thread page, without refetching. */
export function patchPost(postId: number, patch: Partial<Post>) {
  patchCache(['thread'], (data) => {
    const d = data as ThreadData | undefined;
    return d?.pages?.some((pg) => pg.items.some((x) => x.id === postId))
      ? {
          ...d,
          pages: d.pages.map((pg) =>
            pg.items.some((x) => x.id === postId)
              ? { ...pg, items: pg.items.map((x) => (x.id === postId ? { ...x, ...patch } : x)) }
              : pg,
          ),
        }
      : data;
  });
}

/** A post as a loaded thread page holds it, if any does. */
export function cachedPost(postId: number): Post | undefined {
  for (const [, data] of queryClient.getQueriesData<ThreadData>({ queryKey: ['thread'] }))
    for (const pg of data?.pages ?? []) {
      const found = pg.items.find((x) => x.id === postId);
      if (found) return found;
    }
  return undefined;
}

/** Reload one thread wherever it's cached: now if it's on screen, else when it next shows. */
export const invalidateThread = (threadId: number) =>
  queryClient.invalidateQueries({
    queryKey: ['thread'],
    predicate: (q) =>
      q.queryKey[1] === threadId || !!(q.state.data as ThreadData | undefined)?.pages?.some((pg) => pg.id === threadId),
  });

/** A copy of cached list data (`items`, or infinite `pages` of them) with item `id` no longer unread; the same object if nothing changed. */
export function clearUnread(data: unknown, id: number): unknown {
  if (!data || typeof data !== 'object') return data;
  const d = data as { items?: { id?: number; unread?: boolean }[]; pages?: unknown[] };
  if (Array.isArray(d.pages)) {
    const pages = d.pages.map((pg) => clearUnread(pg, id));
    return pages.every((pg, i) => pg === d.pages![i]) ? data : { ...d, pages };
  }
  if (!d.items?.some((x) => x?.id === id && x.unread)) return data;
  return { ...d, items: d.items.map((x) => (x?.id === id && x.unread ? { ...x, unread: false } : x)) };
}

/**
 * A thread's row in a list already loaded (forum, feed, watched), for what its own page doesn't show
 * (views). No request: undefined when it isn't cached (a deep link). Thread rows are told from other
 * items with the same id (media in the media feed) by their `sticky` flag.
 */
export function cachedThreadSummary(threadId: number): ThreadSummary | undefined {
  for (const q of queryClient.getQueryCache().getAll()) {
    if (!['forum', 'feed', 'watched'].includes(String(q.queryKey[0]))) continue;
    const d = q.state.data as { items?: unknown[]; pages?: { items?: unknown[] }[] } | undefined;
    const items = d?.pages ? d.pages.flatMap((pg) => pg?.items ?? []) : (d?.items ?? []);
    const hit = items.find(
      (x) => !!x && typeof x === 'object' && 'sticky' in x && (x as ThreadSummary).id === threadId,
    );
    if (hit) return hit as ThreadSummary;
  }
  return undefined;
}

/** Clear the unread flag of one thread or conversation in every cached list under these keys. */
export const markReadInCache = (id: number, keys: string[]) => patchCache(keys, (d) => clearUnread(d, id));
