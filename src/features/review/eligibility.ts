const DAY = 86_400_000;

/** What the app has stored about this install (MMKV, see review.ts). Times are epoch ms. */
export type ReviewState = {
  firstLaunch: number;
  activeDays: number;
  engagements: number;
  /** Past prompts: app version and time. Only the last year matters. */
  asks: { version: string; at: number }[];
  problemAt?: number;
};

/** This moment: who is using the app and how this launch has gone. */
export type ReviewMoment = {
  now: number;
  version: string;
  signedIn: boolean;
  /** A request failed or the session expired since launch. */
  troubled: boolean;
  offline: boolean;
};

/**
 * Whether the store's review prompt may be asked for now (policy approved for 1.2.0): a signed-in member
 * who has used the app for a week, on 5 different days, with 10 posts, reactions, bookmarks or finished
 * threads; never twice on one version, at most every 90 days and 3 times a year; not after a failed
 * request, while offline, or within 30 days of reporting a problem.
 */
export function reviewEligible(s: ReviewState, m: ReviewMoment): boolean {
  const lastYear = s.asks.filter((a) => m.now - a.at < 365 * DAY);
  const last = Math.max(0, ...s.asks.map((a) => a.at));
  return (
    m.signedIn &&
    !m.troubled &&
    !m.offline &&
    m.now - s.firstLaunch >= 7 * DAY &&
    s.activeDays >= 5 &&
    s.engagements >= 10 &&
    !s.asks.some((a) => a.version === m.version) &&
    m.now - last >= 90 * DAY &&
    lastYear.length < 3 &&
    (s.problemAt === undefined || m.now - s.problemAt >= 30 * DAY)
  );
}
