import { queryOptions, useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { type Alert, type ConversationSummary, dom, parseAlerts } from 'scubatalk-sdk';
import { isMessageAlert } from '@/features/alerts/format';
import { setAlertRead } from '@/features/alerts/queries';
import { useContentFilters } from '@/features/safety/filters';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import type { ConversationPages } from './pages';

/** A new alert about a direct message (a reaction, say) makes its conversation unread, as a new message does. */

const messageAlertsQuery = queryOptions({
  queryKey: ['messageAlerts'],
  // `skip_mark_read`: a plain read of this page marks every alert as seen, which would clear the Alerts tab's count.
  queryFn: async ({ signal }) =>
    parseAlerts((await db.page('/account/alerts?skip_mark_read=1', { signal })).text).items.filter(
      (a) => a.unread && isMessageAlert(a),
    ),
  staleTime: 30_000,
});

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
/** The alert links only to a message. Its link text is the conversation's title. */
const alertTitle = (a: Alert) => clean(dom(a.html).querySelector('a.fauxBlockLink-blockLink')?.text ?? '');

type Row = Pick<ConversationSummary, 'id' | 'title' | 'unread' | 'participants'>;

/**
 * Which of these conversations (newest first) the unread alerts are about, and how many conversations that makes unread
 * that ScubaBoard doesn't already count.
 */
export function matchAlerts(alerts: readonly Alert[], conversations: readonly Row[]) {
  const byId = new Map<number, Alert>();
  const elsewhere = new Set<string>();
  for (const a of alerts) {
    const title = alertTitle(a);
    const same = conversations.filter((c) => clean(c.title) === title);
    // ponytail: two conversations with one title and the same member can't be told apart; the newest one gets the dot.
    // The list leaves out some members of a big group, so a single title match is enough.
    const c = same.find((x) => x.participants.some((p) => p.id === a.user?.id)) ?? (same.length === 1 ? same[0] : null);
    if (!c) elsewhere.add(title);
    else if (!byId.has(c.id)) byId.set(c.id, a);
  }
  const unread = new Set(conversations.filter((c) => c.unread).map((c) => c.id));
  return { byId, extra: elsewhere.size + [...byId.keys()].filter((id) => !unread.has(id)).length };
}

/**
 * Unread conversations: new messages plus unread alerts. `conversations`: the rows on screen; elsewhere, the list as last
 * loaded. Without rows it asks for the alerts only when ScubaBoard says there are new ones.
 */
export function useUnreadConversations(conversations?: readonly ConversationSummary[]) {
  const { loggedIn, visitor } = useSession();
  const filters = useContentFilters();
  const enabled = useIsFocused() && loggedIn && (!!conversations || visitor.alertsUnviewed > 0);
  const alerts = useQuery({ ...messageAlertsQuery, enabled }).data;
  const rows =
    conversations ??
    queryClient
      .getQueryData<{ pages: { items: ConversationSummary[] }[] }>(['conversations', 'all'])
      ?.pages.flatMap((p) => p.items) ??
    [];
  const { byId, extra } = matchAlerts(
    loggedIn ? (alerts ?? []).filter((a) => !filters.hides(a.user?.id, a.text)) : [],
    rows,
  );
  // With no list loaded yet, the alerts may be about conversations ScubaBoard already counts.
  const count = rows.length ? visitor.conversationsUnread + extra : Math.max(visitor.conversationsUnread, extra);
  return { alerts: byId, count };
}

let checkedAt = -1;
/** A conversation is on screen: the alerts about it are read, here and on ScubaBoard. */
export async function readMessageAlerts(c: ConversationPages['pages'][number]) {
  const cached = queryClient.getQueryData(messageAlertsQuery.queryKey);
  const unviewed = db.visitor.alertsUnviewed;
  // Asks ScubaBoard only when there are other new alerts than last time: an open conversation looks every 20 seconds.
  const changed = unviewed > 0 && unviewed !== checkedAt;
  if (!cached?.length && !changed) return;
  checkedAt = unviewed;
  const alerts = changed || !cached ? await queryClient.fetchQuery({ ...messageAlertsQuery, staleTime: 0 }) : cached;
  const ids = new Set(c.items.map((m) => m.id));
  const messageId = (a: Alert) => Number(a.url?.match(/\/replies\/(\d+)/)?.[1]);
  const read = alerts.filter((a) => ids.has(messageId(a)) || alertTitle(a) === clean(c.title));
  if (!read.length) return;
  queryClient.setQueryData(messageAlertsQuery.queryKey, (d) => d?.filter((a) => !read.includes(a)));
  await Promise.all(read.map((a) => setAlertRead(a.id, false)));
  void queryClient.invalidateQueries({ queryKey: ['alerts'] });
}
