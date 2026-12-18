import type { InfiniteData } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { isScubaTalkError, type Post } from 'scubatalk-sdk';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';

/** How often an open thread asks for new posts (agreed pace: one small request every 20 s). */
const POLL_MS = 20_000;
/** Give up on one check after this long; the next one tries again. */
const POLL_TIMEOUT_MS = 12_000;
/** Wait after the site says it's busy or refuses a check (or longer, when it says how long). */
const BUSY_MS = 60_000;

type Page = { id: number; page: number; totalPages: number; items: Post[] };

/** The loaded page that ends the thread, if the last page is loaded. */
export const loadedLastPage = (pages: readonly Page[]) => {
  const last = pages.at(-1);
  return last && last.page >= last.totalPages ? last : undefined;
};

/** Where to ask from: the newest post on the thread's loaded last page. */
export const newestDate = (pages: readonly Page[]) => {
  const dates = (loadedLastPage(pages)?.items ?? []).map((p) => p.date).filter((d) => d > 0);
  return dates.length ? Math.max(...dates) : undefined;
};

/**
 * `data` with `posts` added to the end of the thread's loaded last page, each once and in thread order. The same
 * object when none is new (or the last page isn't loaded). Live posts aren't marked unread: they get their own pill.
 */
export function appendNewPosts<D extends InfiniteData<Page>>(
  data: D | undefined,
  posts: readonly Post[],
): D | undefined {
  const last = data && loadedLastPage(data.pages);
  if (!data || !last) return data;
  const have = new Set(data.pages.flatMap((pg) => pg.items.map((p) => p.id)));
  const fresh = posts.filter((p) => !have.has(p.id)).map((p) => ({ ...p, unread: false }));
  if (!fresh.length) return data;
  const items = [...last.items, ...fresh].sort((a, b) => (a.position ?? 0) - (b.position ?? 0) || a.date - b.date);
  return { ...data, pages: [...data.pages.slice(0, -1), { ...last, items }] };
}

/**
 * New posts in an open thread: while the screen is focused, the app in the foreground and the thread's last page
 * loaded, asks every 20 s (low priority, one request at a time) for posts after the newest one shown, and adds them
 * to the end. When more came than the site sends at once, the thread reloads instead. Returns the ids that arrived
 * this way, oldest first (the screen offers a pill to them); `seen` clears them.
 */
export function useLivePosts(key: readonly unknown[], enabled: boolean) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  const [arrived, setArrived] = useState<number[]>([]);
  const on = enabled && focused && foreground;
  const keyHash = JSON.stringify(key);

  useEffect(() => {
    if (!on) return;
    const queryKey = JSON.parse(keyHash) as unknown[];
    let timer: ReturnType<typeof setTimeout>;
    let stop = false;
    const ctl = new AbortController();
    const tick = async () => {
      let delay = POLL_MS;
      const data = queryClient.getQueryData<InfiniteData<Page>>(queryKey);
      const last = data && loadedLastPage(data.pages);
      const after = data && newestDate(data.pages);
      if (last && after) {
        try {
          const fresh = await db.threads.newPosts(last.id, after, {
            priority: 'low',
            signal: ctl.signal,
            timeout: POLL_TIMEOUT_MS,
          });
          if (stop) return;
          if (fresh.more) void queryClient.invalidateQueries({ queryKey });
          else if (fresh.items.length) {
            const before = queryClient.getQueryData<InfiniteData<Page>>(queryKey);
            const next = appendNewPosts(before, fresh.items);
            if (next !== before) {
              queryClient.setQueryData(queryKey, next);
              const had = new Set(before?.pages.flatMap((pg) => pg.items.map((p) => p.id)));
              setArrived((a) => [...a, ...fresh.items.filter((p) => !had.has(p.id)).map((p) => p.id)]);
            }
          }
        } catch (e) {
          if (stop) return;
          // A dead connection or offline: try again at the usual pace. The site busy or refusing: back off.
          if (!isScubaTalkError(e, 'NETWORK') && !isScubaTalkError(e, 'TIMEOUT'))
            delay = Math.max(BUSY_MS, (isScubaTalkError(e) ? (e.retryAfter ?? 0) : 0) * 1000);
        }
      }
      if (!stop) timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stop = true;
      clearTimeout(timer);
      ctl.abort();
    };
  }, [on, keyHash]);

  const seen = useCallback(() => setArrived((a) => (a.length ? [] : a)), []);
  return { arrived, seen };
}
