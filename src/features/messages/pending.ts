/** A message typed in the conversation screen, shown at the end of the list until the site has it. */
export type Pending = {
  key: string;
  text: string;
  html: string;
  /** When it was sent (ms). */
  at: number;
  /** Highest message id loaded when it was sent: the real one is newer. */
  after: number;
  /** A definite failure leaves the list (its text goes back into the field). */
  status: 'sending' | 'sent' | 'unknown';
};

type Msg = { id: number; author: { id: number }; date: number };

/**
 * The pending messages still to show. A sent (or maybe-sent) one goes once the loaded pages hold a newer
 * message of yours from around then; each real message settles one pending, oldest first.
 */
export function unsettled(pending: Pending[], messages: Msg[], me: number | undefined): Pending[] {
  const claimed = new Set<number>();
  return pending.filter((p) => {
    if (p.status === 'sending') return true;
    const hit = messages.find(
      (m) => m.author.id === me && m.id > p.after && m.date >= p.at / 1000 - 300 && !claimed.has(m.id),
    );
    if (hit) claimed.add(hit.id);
    return !hit;
  });
}
