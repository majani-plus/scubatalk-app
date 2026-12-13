import { useIsFocused } from 'expo-router';
import { type InfiniteData, keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { ForumFilters, Post } from 'scubatalk-client';
import { useState } from 'react';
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
    queryFn: ({ signal }) => db.forums.list({ signal }),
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
type ThreadPageResult = Awaited<ReturnType<typeof db.threads.get>> & { focusPostId?: number };
type ThreadData = InfiniteData<ThreadPageResult>;

/**
 * A thread as pages loaded in both directions. The first load opens where the reader should land:
 * a specific post, the first unread post, or a page.
 */
export function useThread(id: number, start: ThreadStart) {
  const enabled = useFocusGate() && (id > 0 || !!start.post);
  // Data fetched since this screen opened is the reader's place; anything older (another visit, the
  // persisted cache) resolves `start` again, so reopening an unread thread lands on its new posts.
  const [openedAt] = useState(Date.now);
  return useInfiniteQuery({
    queryKey: ['thread', id, start],
    enabled,
    initialPageParam: null as { thread: number; page: number } | null,
    queryFn: async ({ pageParam, signal, queryKey }): Promise<ThreadPageResult> => {
      // A refetch (stale on focus, after a reply) restarts at the first page. Reload the page the reader
      // already has, not wherever `start` resolves now: the first unread post moves as you read.
      const state = pageParam ? undefined : queryClient.getQueryState<ThreadData>(queryKey);
      const had = state && state.dataUpdatedAt >= openedAt ? state.data?.pages[0] : undefined;
      const at = pageParam ?? (had && { thread: had.id, page: had.page });
      const page: ThreadPageResult = at
        ? { ...(await db.threads.get(at.thread, { page: at.page, signal })), focusPostId: had?.focusPostId }
        : start.post
          ? await db.posts.get(start.post, { signal })
          : start.page
            ? await db.threads.get(id, { page: start.page, signal })
            : start.unread
              ? await db.threads.unread(id, { signal })
              : await db.threads.get(id, { signal });
      // Reading a thread's last page clears its unread state on the site; mirror that in cached lists.
      if (page.page >= page.totalPages) markReadInCache(page.id, ['forum', 'feed', 'watched']);
      return page;
    },
    // Thread id comes from the loaded page, so post links (no thread id yet) page correctly too.
    getNextPageParam: (last) => (last.page < last.totalPages ? { thread: last.id, page: last.page + 1 } : undefined),
    getPreviousPageParam: (first) => (first.page > 1 ? { thread: first.id, page: first.page - 1 } : undefined),
    staleTime: 30_000,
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

/** Clear the unread flag of one thread or conversation in every cached list under these keys. */
export const markReadInCache = (id: number, keys: string[]) => patchCache(keys, (d) => clearUnread(d, id));
