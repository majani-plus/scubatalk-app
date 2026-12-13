import { useInfiniteQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { MediaSummary, Paged, ThreadSummary } from 'scubatalk-client';
import { db } from '@/sdk/client';

export type ThreadFeed = 'unread' | 'watched' | 'new';

/** Feeds page through a snapshot: page 1 returns its `url`, later pages pass it back. */
type Cursor = { page: number; url?: string };
type Page<T> = Paged<T> & { url?: string };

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
      if (feed === 'unread') return db.feeds.unreadPosts({ ...pageParam, signal });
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
