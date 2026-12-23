import type { ReviewState } from '@/features/review/eligibility';

const DAY = 86_400_000;
/** Posts in a thread for finishing it to count as a long read. */
const LONG_THREAD = 20;

/**
 * Whether the "Support ScubaBoard" card may show at the end of this thread: regular members only (two weeks, 7
 * different days, 10 posts, reactions, bookmarks or finished threads), after a long thread, at most every 120 days,
 * not within 30 days of a rating prompt, and never again after "No thanks".
 */
export function supportCardDue(
  s: Pick<ReviewState, 'firstLaunch' | 'activeDays' | 'engagements' | 'asks'> & { declined: boolean; shownAt?: number },
  posts: number,
  now: number,
): boolean {
  return (
    !s.declined &&
    posts >= LONG_THREAD &&
    now - s.firstLaunch >= 14 * DAY &&
    s.activeDays >= 7 &&
    s.engagements >= 10 &&
    (s.shownAt === undefined || now - s.shownAt >= 120 * DAY) &&
    s.asks.every((a) => now - a.at >= 30 * DAY)
  );
}
