import { refreshUnread } from '@/features/push/unread';
import type { QueryCacheNotifyEvent } from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';
import { Alert, AppState } from 'react-native';
import type { AccountStatus, UserRef, Visitor } from 'scubatalk-sdk';
import { storage } from '@/services/storage';
import { s } from '@/strings';
import { db } from './client';
import { queryClient } from './query';

/** `checking`: no page has loaded yet this launch, so a guest state isn't known yet (show loading, not Log in). */
/** `account`: the logged-in account's standing (e.g. awaiting admin approval), from the site's notices. */
export type Session = {
  loggedIn: boolean;
  checking: boolean;
  user?: UserRef;
  visitor: Visitor;
  account: AccountStatus;
};

const LAST_USER = 'session.lastUser';
/** Queries that don't load a ScubaBoard page, so they say nothing about the session. */
const OFF_SITE = new Set(['app-status']);

/**
 * What a query cache event says about the session: `page` when a site query fetched (the SDK has read
 * `db.loggedIn` from the page), `failed` when it errored (offline, site down: login state unknown).
 * Fetch starts, cache patches (`setQueryData`) and restored queries say nothing.
 */
export function siteAnswer(e: QueryCacheNotifyEvent): 'page' | 'failed' | undefined {
  if (e.type !== 'updated' || OFF_SITE.has(String(e.query.queryKey[0]))) return;
  if (e.action.type === 'success' && !e.action.manual) return 'page';
  if (e.action.type === 'error') return 'failed';
}

/** A site request finished this launch (ends `checking`). */
let checked = false;
/** A site page loaded (or the session changed), so `db.loggedIn` is the truth, not the remembered user. */
let known = false;
let snapshot: Session = read();
const listeners = new Set<() => void>();

function read(): Session {
  // Until a page says otherwise, trust the last known user so an offline cold start knows who you are.
  const last = storage.getString(LAST_USER);
  const user = db.user ?? (last ? (JSON.parse(last) as UserRef) : undefined);
  const loggedIn = db.loggedIn || (!known && !!last);
  return {
    loggedIn,
    checking: !checked && !loggedIn,
    user: loggedIn ? user : undefined,
    visitor: db.visitor,
    account: db.accountStatus,
  };
}

function update() {
  if (db.user) storage.set(LAST_USER, JSON.stringify(db.user));
  else if (known && !db.loggedIn) storage.remove(LAST_USER);
  const next = read();
  if (
    next.loggedIn === snapshot.loggedIn &&
    next.checking === snapshot.checking &&
    JSON.stringify(next.user) === JSON.stringify(snapshot.user) &&
    next.visitor === snapshot.visitor &&
    next.account === snapshot.account
  )
    return;
  snapshot = next;
  for (const l of listeners) l();
}

let wired = false;
function wire() {
  if (wired) return;
  wired = true;
  db.on('session', (e) => {
    // Login, logout and expiry are answers from the site; 'restored' only loaded saved cookies.
    if (e.type !== 'restored') known = true;
    update();
  });
  db.on('visitor', update);
  db.on('account-status', update);
  // Any page can flip logged-in state (cookie expired, logged in elsewhere). The SDK updates it while
  // parsing, after its 'response' event, so check whenever a site query settles.
  queryClient.getQueryCache().subscribe((e) => {
    const answer = siteAnswer(e);
    if (!answer) return;
    if (answer === 'page') known = true;
    checked = true;
    update();
  });
}

/** Who is logged in and the unread counts, kept current from SDK events. */
export function useSession(): Session {
  wire();
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => snapshot,
  );
}

export type CanWrite = { ok: true } | { ok: false; reason: string; detail?: string };

/**
 * Whether this account may write (post, react, vote, bookmark, follow, message, upload). Accounts awaiting
 * approval or email confirmation, and banned ones, can only read: say so instead of letting the site refuse.
 * Guests count as ok here: their entry points send them to Log in.
 */
export function canWrite(session: Session = snapshot): CanWrite {
  const st = session.account.state;
  if (!session.loggedIn || st === 'valid') return { ok: true };
  return { ok: false, reason: s.write[st], ...(session.account.notices[0] && { detail: session.account.notices[0] }) };
}

export const useCanWrite = () => canWrite(useSession());

/** For write handlers: true to go ahead; false after telling the member why they can't (with the site's own notice). */
export function guardWrite(): boolean {
  wire();
  const c = canWrite();
  if (!c.ok) Alert.alert(c.reason, c.detail);
  return c.ok;
}

let lastPoll = 0;
const poll = () => {
  lastPoll = Date.now();
  void refreshUnread().catch(() => {});
};

/**
 * Keep badge counts fresh while the app is open: one small low-priority request a minute when
 * logged in and in the foreground. Push (when set up) makes this a fallback.
 */
export function useVisitorPolling() {
  const { loggedIn } = useSession();
  useEffect(() => {
    if (!loggedIn) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      stop();
      // iOS goes inactive→active for every share sheet and photo picker: don't poll each time.
      if (Date.now() - lastPoll >= 60_000) poll();
      timer = setInterval(poll, 60_000);
    };
    const stop = () => timer && clearInterval(timer);
    if (AppState.currentState === 'active') start();
    const sub = AppState.addEventListener('change', (st) => (st === 'active' ? start() : stop()));
    return () => {
      stop();
      sub.remove();
    };
  }, [loggedIn]);
}
