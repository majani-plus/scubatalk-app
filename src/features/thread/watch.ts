import type { Paged, ThreadSummary } from 'scubatalk-client';
import { queryClient } from '@/sdk/query';

/**
 * Whether you get emails for a watched thread, as far as the app knows: the threads page doesn't say,
 * so this reads the cached watched list (no request). Undefined when the thread isn't in it.
 */
export function cachedWatchEmail(threadId: number): boolean | undefined {
  const q = queryClient.getQueryState<Paged<ThreadSummary>>(['watched']);
  // An invalidated list may predate a watch change made since.
  const hit = q?.isInvalidated ? undefined : q?.data?.items.find((x) => x.id === threadId);
  return hit ? !!hit.watchEmail : undefined;
}
