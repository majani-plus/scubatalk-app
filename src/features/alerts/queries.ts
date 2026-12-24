import { type InfiniteData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import type { Alert, Paged } from 'scubatalk-sdk';
import { alertsSeen } from '@/features/push/unread';
import { db } from '@/sdk/client';

/** Alerts, one page at a time as the list scrolls. Only while focused and logged in. */
export function useAlerts(loggedIn: boolean) {
  const enabled = useIsFocused() && loggedIn;
  return useInfiniteQuery({
    queryKey: ['alerts'],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const page = await db.alerts.list({ page: pageParam, signal });
      if (pageParam === 1) alertsSeen();
      return page;
    },
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
}

/** A write: runs only when a person taps "Mark all read". */
export function useMarkAllAlertsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => db.alerts.markAllRead(),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['messageAlerts'] });
      return qc.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}

/** A copy of the cached alert pages with alert `id` read or unread. */
export const setAlertUnread = (data: InfiniteData<Paged<Alert>> | undefined, id: number, unread: boolean) =>
  data && {
    ...data,
    pages: data.pages.map((p) => ({ ...p, items: p.items.map((a) => (a.id === id ? { ...a, unread } : a)) })),
  };

/**
 * Set one alert read or unread (explicit, so repeating it is safe; `toggleRead` would flip whatever the
 * site has). The JSON reply's visitor counts update the session (tab badge).
 */
export const setAlertRead = (id: number, unread: boolean) => db.alerts.setRead(id, !unread);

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
    onSettled: () => void qc.invalidateQueries({ queryKey: ['messageAlerts'] }),
  });
}
