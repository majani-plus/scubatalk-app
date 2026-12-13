import { type InfiniteData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { Alert, Paged } from 'scubatalk-client';
import { db } from '@/sdk/client';

/** Alerts, one page at a time as the list scrolls. Only while focused and logged in. */
export function useAlerts(loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: ['alerts'],
    enabled,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => db.alerts.list({ page: pageParam, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}

/** A write: runs only when a person taps "Mark all read". */
export function useMarkAllAlertsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => db.alerts.markAllRead(),
    onSettled: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });
}

/** A copy of the cached alert pages with alert `id` read or unread. */
export const setAlertUnread = (data: InfiniteData<Paged<Alert>> | undefined, id: number, unread: boolean) =>
  data && {
    ...data,
    pages: data.pages.map((p) => ({ ...p, items: p.items.map((a) => (a.id === id ? { ...a, unread } : a)) })),
  };

/** A write: long-press an alert to mark it read or unread. Flips the row at once and puts it back on failure. */
export function useToggleAlertRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: Alert) => db.alerts.toggleRead(a.id),
    onMutate: (a) => qc.setQueryData<InfiniteData<Paged<Alert>>>(['alerts'], (d) => setAlertUnread(d, a.id, !a.unread)),
    onError: (_e, a) =>
      qc.setQueryData<InfiniteData<Paged<Alert>>>(['alerts'], (d) => setAlertUnread(d, a.id, a.unread)),
    // The site's unread count (tab badge) comes back with the next JSON reply.
  });
}
