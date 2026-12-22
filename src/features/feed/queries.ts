import { type InfiniteData, useInfiniteQuery, useMutation } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { MediaSummary, Paged, ThreadSummary } from 'scubatalk-sdk';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';

export type ThreadFeed = 'unread' | 'watched' | 'new';

/** Feeds page through a snapshot: page 1 returns its `url`, later pages pass it back. */
type Cursor = { page: number; url?: string };
/** `at`: when page 1 was asked for (later pages come from its snapshot). */
type Page<T> = Paged<T> & { url?: string; at?: number };

const next = (last: Page<unknown>): Cursor | undefined =>
  last.page < last.totalPages ? { page: last.page + 1, url: last.url } : undefined;

/** Unread, watched or all-new threads. Only fetches while the screen is focused and the tab is active. */
export function useThreadFeed(feed: ThreadFeed, active: boolean) {
  const enabled = useIsFocused() && active;
  return useInfiniteQuery({
    // Not ['watched']: that key holds a plain query (the Forums carousel).
    queryKey: ['feed', feed],
    enabled,
    initialPageParam: { page: 1 } as Cursor,
    queryFn: ({ pageParam, signal }): Promise<Page<ThreadSummary>> => {
      if (feed === 'watched') return db.threads.watched({ page: pageParam.page, signal });
      if (feed === 'unread') {
        const at = Date.now();
        return db.feeds.unreadPosts({ ...pageParam, signal }).then((p) => ({
          ...p,
          // For a few minutes after "Mark all read" the site still lists the threads it marked.
          items: readBefore ? p.items.filter((x) => (x.lastPost?.date ?? x.startDate ?? 0) > readBefore) : p.items,
          ...(!pageParam.url && { at }),
        }));
      }
      return db.feeds.newPosts({ ...pageParam, signal });
    },
    getNextPageParam: next,
  });
}

export function useMediaFeed(active: boolean) {
  const enabled = useIsFocused() && active;
  return useInfiniteQuery({
    queryKey: ['feed', 'media'],
    enabled,
    initialPageParam: { page: 1 } as Cursor,
    queryFn: ({ pageParam, signal }): Promise<Page<MediaSummary>> => db.feeds.newMedia({ ...pageParam, signal }),
    getNextPageParam: next,
  });
}

/** "Mark all read" time, in Unix seconds (0: not this session). */
let readBefore = 0;

/**
 * Mark every forum and thread read, up to when the unread list was loaded (posts that came in since stay
 * unread). The list empties at once: refetching would get the site's cached results back.
 */
export function useMarkAllRead() {
  return useMutation({
    mutationFn: (before: Date) => db.forums.markAllRead({ before }),
    onSuccess: (_, before) => {
      readBefore = Math.floor(before.getTime() / 1000);
      queryClient.setQueryData<InfiniteData<Page<ThreadSummary>, Cursor>>(
        ['feed', 'unread'],
        (d) =>
          d && {
            pages: d.pages.slice(0, 1).map((p) => ({ ...p, items: [], totalPages: p.page })),
            pageParams: d.pageParams.slice(0, 1),
          },
      );
      // Unread dots and bold rows elsewhere: reloaded when next shown.
      void queryClient.invalidateQueries({
        predicate: ({ queryKey: [k, sub] }) =>
          k === 'forums' || k === 'forum' || k === 'watched' || (k === 'feed' && sub !== 'unread'),
      });
    },
  });
}
