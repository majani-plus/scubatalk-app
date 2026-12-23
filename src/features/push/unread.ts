import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { resolveLink } from 'scubatalk-sdk';
import { db } from '@/sdk/client';

import WebPush from '../../../modules/web-push';
import { countOf, type Shown, toDismiss } from './shown';

/** Keeps the phone's notifications and the app icon's number in step with what's unread on ScubaBoard. */

async function shownNow(): Promise<Shown[]> {
  const all = await Notifications.getPresentedNotificationsAsync().catch(() => []);
  return all.map(({ request }) => {
    // iOS: the extension puts `url` in the payload. Android: PushService puts these in the notification's extras.
    const payload = (request.trigger as { payload?: Record<string, unknown> } | null)?.payload;
    const data = { ...payload, ...request.content.data };
    return {
      id: request.identifier,
      url: typeof data.url === 'string' ? data.url : undefined,
      body: request.content.body ?? '',
      group: typeof data.group === 'string' ? data.group : undefined,
      summary: data.summary === true,
    };
  });
}

async function dismiss(match: (n: Shown) => boolean, shown?: Shown[]): Promise<boolean> {
  const ids = toDismiss(shown ?? (await shownNow()), match);
  await Promise.all(ids.map((id) => Notifications.dismissNotificationAsync(id).catch(() => {})));
  return ids.length > 0;
}

const setBadge = (n: number) => void Notifications.setBadgeCountAsync(n).catch(() => {});

/**
 * Asks ScubaBoard for the unread counts, then sets the icon's number and takes away notifications for things already
 * read, here or on the website. Only ones shown before asking: a newer one may not be in the counts yet.
 */
export async function refreshUnread(): Promise<void> {
  const started = clears;
  const before = await shownNow();
  const { conversationsUnread, alertsUnviewed } = await db.auth.refreshVisitor({ priority: 'low' });
  // Signed out, or someone else signed in, while this was on its way.
  if (started !== clears) return;
  setBadge(conversationsUnread + alertsUnviewed);
  await dismiss((n) => {
    const count = countOf(n);
    return (count === 'message' || !alertsUnviewed) && (count === 'alert' || !conversationsUnread);
  }, before);
}

const refreshQuietly = () => void refreshUnread().catch(() => {});

/** A conversation's messages are on screen: their notifications go. `opened`: just opened, so the counts changed. */
export async function conversationSeen(c: { id: number; items: { id: number }[] }, opened = false) {
  const ids = new Set(c.items.map((m) => m.id));
  const gone = await dismiss((n) => {
    const target = n.url ? resolveLink(n.url) : undefined;
    return target?.type === 'conversation' ? target.id === c.id : target?.type === 'message' && ids.has(target.id);
  });
  if (gone || (opened && db.visitor.conversationsUnread)) refreshQuietly();
}

/** A page of a thread is on screen: notifications about its posts go. */
export async function threadSeen(page: { items: { id: number }[] }) {
  const ids = new Set(page.items.map((p) => p.id));
  const gone = await dismiss((n) => {
    const target = n.url ? resolveLink(n.url) : undefined;
    return target?.type === 'post' ? ids.has(target.id) : target?.type === 'thread' && ids.has(target.postId ?? 0);
  });
  if (gone || db.visitor.alertsUnviewed) refreshQuietly();
}

/** The alerts list is on screen, which ScubaBoard counts as having seen them. */
export const alertsSeen = refreshQuietly;

let clears = 0;
/** Signed out: nothing on the phone may still show this member's activity. */
export async function clearNotifications() {
  clears++;
  await Notifications.dismissAllNotificationsAsync().catch(() => {});
  await Notifications.setBadgeCountAsync(0).catch(() => {});
}

let openTitle: string | undefined;
/** The conversation on screen, or undefined. Its new messages appear in it, so they need no banner. */
export function setOpenConversation(title: string | undefined) {
  openTitle = title;
  WebPush?.setOpenConversation?.(title ?? null);
}
export const isOpenConversation = (title: string | null) => !!openTitle && title === openTitle;

/** A push arrived while the app runs. */
export function onPushArrived(listener: () => void): () => void {
  const sub =
    Platform.OS === 'android'
      ? WebPush?.addListener?.('onPush', listener)
      : Notifications.addNotificationReceivedListener(listener);
  return () => sub?.remove();
}

/**
 * Opens what a tapped notification is about, on top of the list it belongs to: Back goes to Messages or Alerts, as in
 * other messaging apps, not to wherever the member was before. The other tabs keep their place.
 */
export function openFromNotification(path: string, inTabs: boolean) {
  if (!inTabs && router.canDismiss()) router.dismissAll();
  router.navigate(path.startsWith('/conversation/') ? '/(tabs)/(alerts)/messages' : '/(tabs)/(alerts)/alerts');
  if (path !== '/' && path !== '/alerts') router.push(path as never);
}
