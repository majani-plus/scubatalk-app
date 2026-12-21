import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { ONBOARDED } from '@/features/account/OnboardingScreen';
import { storage } from '@/services/storage';
import { WHATS_NEW } from './notes';

/** The last app version this phone has shown (or skipped) What's New for. */
export const SEEN_KEY = 'whatsNew.seen';

export const appVersion = () => Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0';

/** Compares dotted versions number by number: 1.1.10 is after 1.1.9. */
export function compareVersions(a: string, b: string): number {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d) return Math.sign(d);
  }
  return 0;
}

/**
 * Whether What's New is due: the notes are for a version after the one last seen, and no later than the app.
 * With nothing seen yet, it's due only for someone who used an older version (`used`), never on a fresh install.
 */
export function whatsNewDue(o: { seen?: string; used: boolean; current: string; notes: string }): boolean {
  if (compareVersions(o.notes, o.current) > 0) return false;
  return o.seen ? compareVersions(o.seen, o.notes) < 0 : o.used;
}

/**
 * At launch: true when the sheet should open. Otherwise records this version as seen, so a fresh install
 * (onboarding not done yet, no saved login) never gets the sheet later for this version.
 */
export function checkWhatsNew(): boolean {
  const current = appVersion();
  const due =
    WHATS_NEW.items.length > 0 &&
    whatsNewDue({
      seen: storage.getString(SEEN_KEY),
      // Versions before What's New left no record: someone who finished onboarding or logged in updated.
      used: !!storage.getBoolean(ONBOARDED) || !!storage.getString('session.lastUser'),
      current,
      notes: WHATS_NEW.version,
    });
  if (!due) storage.set(SEEN_KEY, current);
  return due;
}

/** The sheet was shown: don't show it again until the next notes. */
export const markWhatsNewSeen = () => storage.set(SEEN_KEY, appVersion());
