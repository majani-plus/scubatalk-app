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

/**
 * Set one alert read or unread, as the site's own alert list does (`alert-toggle` with `unread=0|1`).
 * Explicit, so repeating it is safe; the SDK's `toggleRead` flips whatever the site has. The JSON reply's
 * visitor counts update the session (tab badge).
 */
export const setAlertRead = (id: number, unread: boolean) =>
  db.request({
    operation: 'alerts.setRead',
    action: `mark alert ${id} ${unread ? 'unread' : 'read'}`,
    path: `/account/alert-toggle?alert_id=${Math.trunc(id)}`,
    method: 'POST',
    idempotent: true,
    fields: { unread: unread ? 1 : 0 },
    parse: () => undefined,
  });

/**
 * A write: flip an alert between read and unread (long-press), or mark it read (tap on an unread one).
 * The row changes at once and goes back on failure.
 */
export function useToggleAlertRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: Alert) => setAlertRead(a.id, !a.unread),
    onMutate: (a) => qc.setQueryData<InfiniteData<Paged<Alert>>>(['alerts'], (d) => setAlertUnread(d, a.id, !a.unread)),
    onError: (_e, a) =>
      qc.setQueryData<InfiniteData<Paged<Alert>>>(['alerts'], (d) => setAlertUnread(d, a.id, a.unread)),
  });
}
