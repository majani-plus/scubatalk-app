/**
 * In-app review prompt (1.2.0). Apple and Google rules: never from a button, no "Enjoying the app?"
 * question first, never at launch, mid-task or after an error.
 */
import * as Application from 'expo-application';
import * as Network from 'expo-network';
import { AppState, Linking, Platform } from 'react-native';
import { db } from '@/sdk/client';
import { storage } from '@/services/storage';
import { type ReviewState, reviewEligible } from './eligibility';

/** ScubaTalk's App Store id (eas.json `ascAppId`). */
const APP_STORE_ID = '6840903232';
const PLAY_PACKAGE = 'app.scubatalk';

const K = {
  firstLaunch: 'review.firstLaunch',
  lastDay: 'review.lastDay',
  activeDays: 'review.activeDays',
  engagements: 'review.engagements',
  asks: 'review.asks',
  problemAt: 'review.problemAt',
} as const;

/** Something that shows the app is useful: counted towards the review prompt. */
export type Engagement = 'post' | 'reaction' | 'bookmark' | 'threadFinished';

/** A request failed (or the session expired) this launch: no prompt until the next one. */
let troubled = false;
let pending = false;
/** Counted once per launch per key (a thread finished twice in one sitting counts once). */
const seen = new Set<string>();

const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local day
const noteActiveDay = () => {
  const d = today();
  if (storage.getString(K.lastDay) === d) return;
  storage.set(K.lastDay, d);
  storage.set(K.activeDays, (storage.getNumber(K.activeDays) ?? 0) + 1);
};

/** Once, at app start: stamps the first launch, counts active days, and watches for failed requests. */
export function startReviewTracking() {
  // Installs from before 1.2.0 start their week at the update.
  if (storage.getNumber(K.firstLaunch) === undefined) storage.set(K.firstLaunch, Date.now());
  noteActiveDay();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') noteActiveDay();
  });
  db.on('error', (e) => {
    // Leaving a screen cancels its requests; a Cloudflare check is the site's, and the app recovers from it.
    if (e.code !== 'ABORTED' && e.code !== 'CHALLENGE') troubled = true;
  });
}

export function noteEngagement(kind: Engagement, key?: string | number) {
  if (key !== undefined) {
    if (seen.has(`${kind}:${key}`)) return;
    seen.add(`${kind}:${key}`);
  }
  storage.set(K.engagements, (storage.getNumber(K.engagements) ?? 0) + 1);
}

/** "Report a problem" tapped: no prompt for 30 days. */
export function noteProblemReported() {
  storage.set(K.problemAt, Date.now());
}

export const readReviewState = (): ReviewState => ({
  firstLaunch: storage.getNumber(K.firstLaunch) ?? Date.now(),
  activeDays: storage.getNumber(K.activeDays) ?? 0,
  engagements: storage.getNumber(K.engagements) ?? 0,
  asks: JSON.parse(storage.getString(K.asks) ?? '[]'),
  problemAt: storage.getNumber(K.problemAt),
});

const version = () => Application.nativeApplicationVersion ?? '0';

async function eligibleNow() {
  const net = await Network.getNetworkStateAsync().catch(() => undefined);
  return reviewEligible(readReviewState(), {
    now: Date.now(),
    version: version(),
    signedIn: db.loggedIn,
    troubled,
    offline: net?.isConnected === false || net?.isInternetReachable === false,
  });
}

/** At a natural pause (back from a thread to a list): asks the store for its review prompt when eligible. */
export function maybeRequestReview() {
  if (pending) return;
  pending = true;
  void (async () => {
    try {
      if (!(await eligibleNow())) return;
      await new Promise((r) => setTimeout(r, 2000));
      if (AppState.currentState !== 'active' || !(await eligibleNow())) return;
      // Loaded here: a dev client built before 1.2.0 has no native module, and importing it would throw.
      const StoreReview = await import('expo-store-review');
      if (!(await StoreReview.isAvailableAsync())) return;
      // Recorded whether or not the store shows anything: neither platform says.
      const now = Date.now();
      const asks = readReviewState().asks.filter((a) => now - a.at < 365 * 86_400_000);
      storage.set(K.asks, JSON.stringify([...asks, { version: version(), at: now }]));
      await StoreReview.requestReview();
    } catch {
      // Nothing to tell the user: the prompt is optional.
    } finally {
      pending = false;
    }
  })();
}

/** Me › Help › Rate ScubaTalk: the store's review page (never the in-app prompt). */
export function openStoreReviewPage() {
  const url =
    Platform.OS === 'ios'
      ? `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`
      : `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`;
  void Linking.openURL(url).catch(() => {});
}
