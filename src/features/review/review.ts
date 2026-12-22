/**
 * In-app review prompt (1.2.0). Apple and Google rules: never from a button, no "Enjoying the app?"
 * question first, never at launch, mid-task or after an error.
 */

/** Something that shows the app is useful: counted towards the review prompt. */
export type Engagement = 'post' | 'reaction' | 'bookmark' | 'threadFinished';

export function noteEngagement(_kind: Engagement) {}

/** At a natural pause (back from a thread to a list): asks the store for its review prompt when eligible. */
export function maybeRequestReview() {}

/** Me › Help › Rate ScubaTalk: the store's review page (never the in-app prompt). */
export function openStoreReviewPage() {}
