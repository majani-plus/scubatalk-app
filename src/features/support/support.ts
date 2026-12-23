import { useQuery } from '@tanstack/react-query';
import { AppState, Linking } from 'react-native';
import { readReviewState } from '@/features/review/review';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { storage } from '@/services/storage';
import { supporterBadge } from '@/ui';
import { supportCardDue } from './cardDue';

const DAY = 86_400_000;
const KEY = 'supporter';

/**
 * The logged-in member's standing, from their own profile page once a day: `badge` when they support ScubaBoard,
 * and `canAsk`: they don't, and the site shows them ads (staff and others can have ads off without a badge).
 */
export function useSupporter(): { badge?: string; canAsk: boolean } {
  const { loggedIn, user } = useSession();
  const id = loggedIn ? (user?.id ?? 0) : 0;
  const q = useQuery({
    queryKey: [KEY, id],
    enabled: id > 0,
    staleTime: DAY,
    queryFn: async ({ signal }) => {
      const m = await db.members.get(id, { signal, priority: 'low' });
      return { badge: supporterBadge(m.badges) ?? null, ads: !!m.ads?.length };
    },
  });
  const badge = q.data?.badge ?? undefined;
  return { badge, canAsk: id > 0 && !!q.data && !badge && q.data.ads };
}

/** ScubaBoard's membership page, in the phone's browser. Asks the site again about the member when they come back. */
export function openSupport() {
  void Linking.openURL(`${db.baseUrl}/account/upgrades`).catch(() => {});
  const sub = AppState.addEventListener('change', (s) => {
    if (s !== 'active') return;
    sub.remove();
    void queryClient.invalidateQueries({ queryKey: [KEY] });
  });
}

const K = { declined: 'support.declined', shownAt: 'support.shownAt' } as const;

/** Whether to show the card now; showing it counts from this moment. */
export function takeSupportCard(posts: number): boolean {
  const now = Date.now();
  const due = supportCardDue(
    {
      ...readReviewState(),
      declined: storage.getBoolean(K.declined) ?? false,
      shownAt: storage.getNumber(K.shownAt),
    },
    posts,
    now,
  );
  if (due) storage.set(K.shownAt, now);
  return due;
}
export const declineSupport = () => storage.set(K.declined, true);
