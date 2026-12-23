import { type LinkTarget, resolveLink } from 'scubatalk-sdk';

/** A notification on the phone's screen. Android shows each group with a `summary`, which must go with its last one. */
export type Shown = { id: string; url?: string; body: string; group?: string; summary?: boolean };

/** What unread count a notification belongs to. A reaction to a direct message is an alert, not a message. */
export function countOf(n: Shown): 'message' | 'alert' | 'unknown' {
  const target: LinkTarget | undefined = n.url ? resolveLink(n.url) : undefined;
  if (!target) return 'unknown';
  const dm = target.type === 'message' || target.type === 'conversation';
  return dm && !/ reacted to your message\b/.test(n.body) ? 'message' : 'alert';
}

/** The ids to take away: those that match, and group summaries with nothing left under them. */
export function toDismiss(shown: readonly Shown[], match: (n: Shown) => boolean): string[] {
  const gone = shown.filter((n) => !n.summary && match(n));
  const left = new Set(shown.filter((n) => !n.summary && !gone.includes(n)).map((n) => n.group));
  return [...gone, ...shown.filter((n) => n.summary && !left.has(n.group))].map((n) => n.id);
}
