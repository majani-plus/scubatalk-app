import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { db } from '@/sdk/client';

import WebPush from '../../../modules/web-push';
import { clearNotifications } from './unread';

/**
 * Push via a ScubaTalk push relay (https://github.com/majani-plus/scubatalk-push-relay; set EXPO_PUBLIC_PUSH_RELAY_URL, unset = push off): the relay gives this device a Web Push endpoint,
 * ScubaBoard encrypts every notification for keys that exist only on the phone, and the phone
 * decrypts (iOS Notification Service Extension, Android PushService). Off unless the build has a
 * relay URL and the native module (plugins/with-push.js, PUSH_ENABLED).
 */
const RELAY = process.env.EXPO_PUBLIC_PUSH_RELAY_URL?.replace(/\/+$/, '');
const STORE_KEY = 'push.registration';
const NETWORK_TIMEOUT = 8000;

/** Everything needed to undo a subscription later, even if the site or relay is down now. */
/** `userId`: the member the site subscription belongs to; pushes are theirs. */
type Registration = {
  id: string;
  manageKey: string;
  endpoint: string;
  token: string;
  p256dh: string;
  auth: string;
  userId?: number;
};

export const pushAvailable = () => !!RELAY && !!WebPush && (Platform.OS === 'ios' || Platform.OS === 'android');

const load = async (): Promise<Registration | null> => {
  const raw = await SecureStore.getItemAsync(STORE_KEY);
  return raw ? (JSON.parse(raw) as Registration) : null;
};
const save = (r: Registration) => SecureStore.setItemAsync(STORE_KEY, JSON.stringify(r));

const withTimeout = <T>(p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT))]);

const relay = async (path: string, init: RequestInit) => {
  const res = await withTimeout(
    fetch(`${RELAY}${path}`, { ...init, headers: { 'content-type': 'application/json', ...init.headers } }),
  );
  if (!res.ok) throw Object.assign(new Error(`relay ${res.status}`), { status: res.status });
  return res;
};

const deviceToken = async () => String((await Notifications.getDevicePushTokenAsync()).data);

export type EnableResult = 'enabled' | 'denied' | 'unavailable';

let busy: Promise<unknown> = Promise.resolve();
/** One enable/disable/sync at a time, so a double tap can't register twice or tear down mid-setup. */
const serial = <T>(task: () => Promise<T>): Promise<T> => {
  const run = busy.then(task, task);
  busy = run.catch(() => undefined);
  return run;
};

/**
 * Ask permission, register with the relay, make keys, subscribe on ScubaBoard. Needs a signed-in
 * session. Idempotent: already enabled → 'enabled' without new keys. Throws on network or site errors
 * (and leaves nothing behind).
 */
export const enablePush = (): Promise<EnableResult> =>
  serial(async () => {
    if (!pushAvailable() || !WebPush) return 'unavailable';
    await retryPendingDelete();
    const existing = await load();
    if (existing && existing.userId === db.user?.id) return 'enabled';
    // A registration from another member (session expired, someone else logged in): drop it first.
    if (existing) await teardown(existing, false);
    // Android 13+ shows the permission prompt only once a channel exists. Same id as PushService.
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync('alerts', {
        name: 'Alerts',
        importance: AndroidImportance.HIGH,
      });
    const { granted } = await Notifications.requestPermissionsAsync();
    if (!granted) return 'denied';

    const token = await deviceToken();
    const keys = await WebPush.generateKeys();
    let reg: Registration | undefined;
    try {
      const res = await relay('/register', { method: 'POST', body: JSON.stringify({ platform: Platform.OS, token }) });
      const { id, manageKey, endpoint } = (await res.json()) as Pick<Registration, 'id' | 'manageKey' | 'endpoint'>;
      reg = { id, manageKey, endpoint, token, ...keys, userId: db.user?.id };
      // Stored before the site call, so a failure (or a crash) can always be undone.
      await save(reg);
      await withTimeout(db.push.subscribe({ endpoint, p256dh: keys.p256dh, auth: keys.auth }));
    } catch (e) {
      if (reg) await teardown(reg, false);
      else await WebPush.deleteKeys();
      throw e;
    }
    setEnabled(true);
    return 'enabled';
  });

/** Unsubscribe on the site (best effort), forget the device on the relay, delete keys. Never throws for network errors. */
export const disablePush = (): Promise<void> =>
  serial(async () => {
    const reg = await load();
    if (reg) await teardown(reg, true);
    else await WebPush?.deleteKeys();
  });

async function teardown(reg: Registration, site: boolean) {
  const [, relayDelete] = await Promise.allSettled([
    site
      ? withTimeout(db.push.unsubscribe({ endpoint: reg.endpoint, p256dh: reg.p256dh, auth: reg.auth }))
      : Promise.resolve(),
    deleteFromRelay(reg),
  ]);
  // The relay forgetting the device is what really stops pushes (it then 410s the site, which drops
  // the subscription). If that failed (offline sign-out), keep what's needed to retry it later.
  if (relayDelete.status === 'rejected')
    await SecureStore.setItemAsync(PENDING_KEY, JSON.stringify({ id: reg.id, manageKey: reg.manageKey }));
  await WebPush?.deleteKeys();
  await SecureStore.deleteItemAsync(STORE_KEY);
  setEnabled(false);
  // Last, with the keys gone: a push that arrived meanwhile goes too. Covers sign-out and a change of member.
  await clearNotifications();
}

const PENDING_KEY = 'push.pendingDelete';
/** DELETE; a 404 means already gone, which is success. */
const deleteFromRelay = (r: Pick<Registration, 'id' | 'manageKey'>) =>
  relay(`/register/${r.id}`, { method: 'DELETE', headers: { 'x-manage-key': r.manageKey } }).catch((e) => {
    if ((e as { status?: number }).status !== 404) throw e;
  });

/** Finish a relay DELETE that failed earlier. Needs no session; safe to call while signed out. */
async function retryPendingDelete() {
  const raw = await SecureStore.getItemAsync(PENDING_KEY);
  if (!raw || !RELAY) return;
  try {
    await deleteFromRelay(JSON.parse(raw) as Pick<Registration, 'id' | 'manageKey'>);
    await SecureStore.deleteItemAsync(PENDING_KEY);
  } catch {
    // Still offline; next launch.
  }
}

/**
 * Call after any login. If push belongs to a different member (their session ended without a
 * sign-out), stop it, so their notifications never reach the new member.
 */
export async function onLogin(userId: number | undefined): Promise<void> {
  const reg = await load();
  if (reg && reg.userId !== userId) await serial(() => teardown(reg, false));
}

/** Call on sign-out, BEFORE the session cookies are cleared (the site unsubscribe needs the session). */
export const onSignOut = disablePush;

/**
 * Call once per launch (signed in or not). Retries a relay DELETE left over from an offline
 * sign-out. Push tokens rotate (and the Android service doesn't forward onNewToken), so compare and
 * update the relay. If the relay forgot the device, register again.
 */
export async function syncPushToken(): Promise<void> {
  const forgotten = await serial(async () => {
    await retryPendingDelete();
    const reg = await load();
    if (!reg || !pushAvailable()) return false;
    const token = await deviceToken();
    if (token === reg.token) return false;
    try {
      await relay(`/register/${reg.id}`, {
        method: 'PUT',
        headers: { 'x-manage-key': reg.manageKey },
        body: JSON.stringify({ token }),
      });
      await save({ ...reg, token });
      return false;
    } catch (e) {
      if ((e as { status?: number }).status !== 404) throw e;
      await teardown(reg, true);
      return true;
    }
  });
  // Permission is already granted, so this doesn't prompt.
  if (forgotten) await enablePush();
}

/**
 * URL to open for a tapped notification (iOS: the extension copies XenForo's `url` into the payload).
 * Android taps come from the web-push module instead (`takeTap`, `onTap`).
 */
export const pushUrl = (response: Notifications.NotificationResponse): string | undefined => {
  const { content, trigger } = response.notification.request;
  const payload = (trigger as { payload?: Record<string, unknown> } | null)?.payload;
  const url = content.data?.url ?? payload?.url;
  return typeof url === 'string' ? url : undefined;
};

// ---------------------------------------------------------------- state for Settings

let enabledState: boolean | undefined;
const listeners = new Set<() => void>();
function setEnabled(v: boolean) {
  enabledState = v;
  for (const l of listeners) l();
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** `undefined` while loading. Pair with `pushAvailable()` to hide the switch in builds without push. */
export function usePushEnabled(): boolean | undefined {
  const enabled = useSyncExternalStore(subscribe, () => enabledState);
  useEffect(() => {
    if (enabledState === undefined) load().then((r) => enabledState === undefined && setEnabled(!!r));
  }, []);
  return enabled;
}
