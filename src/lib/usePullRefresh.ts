import type { InfiniteData, QueryKey } from '@tanstack/react-query';
import { useState } from 'react';
import { queryClient } from '@/sdk/query';

/** Infinite data cut back to its first page (the same object if there's nothing to cut). */
export const firstPageOnly = <T>(d: InfiniteData<T> | undefined) =>
  d && d.pages.length > 1 ? { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) } : d;

/**
 * Spinner state for pull-to-refresh only. Background refetches (focus, stale data) stay silent,
 * so content never slides down on its own. With `infiniteKey`, the list starts over from its first page:
 * a refetch would reload every page scrolled so far (and feeds' later pages belong to an old snapshot).
 */
export function usePullRefresh(refetch: () => Promise<{ isError: boolean }>, infiniteKey?: QueryKey) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    const before = infiniteKey && queryClient.getQueryState<InfiniteData<unknown>>(infiniteKey);
    try {
      if (infiniteKey) queryClient.setQueryData<InfiniteData<unknown>>(infiniteKey, firstPageOnly);
      const r = await refetch();
      // Offline or the site failed: put back the pages scrolled so far.
      if (r.isError && infiniteKey && before?.data)
        queryClient.setQueryData(infiniteKey, before.data, { updatedAt: before.dataUpdatedAt });
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, onRefresh: () => void onRefresh() };
}
