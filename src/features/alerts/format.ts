// Pure helpers (no React Native, no SDK client) so they test without mocks.

export type AlertKind = 'quote' | 'mention' | 'reaction' | 'reply' | 'follow' | 'other';

/** The site sends alerts as plain sentences; infer the kind from the verb. */
export function alertKind(text: string): AlertKind {
  if (/\bquoted\b/.test(text)) return 'quote';
  if (/\bmentioned\b/.test(text)) return 'mention';
  if (/\breacted\b/.test(text)) return 'reaction';
  if (/\bfollow/.test(text)) return 'follow';
  if (/\b(replied|posted|started a thread|commented)\b/.test(text)) return 'reply';
  return 'other';
}

/**
 * Split an alert sentence into actor, connecting words and target, so the target can be bold:
 * "crofrog quoted your post in the thread **Gas density limits**." Anything unrecognised comes back
 * whole in `middle`.
 */
export function alertParts(text: string, actor?: string) {
  const hasActor = !!actor && text.startsWith(actor);
  let rest = hasActor ? text.slice(actor.length) : text;
  let end = '';
  const more = rest.match(/\.\s+There may be more posts after this\.$/);
  if (more) {
    end = more[0];
    rest = rest.slice(0, -end.length);
  } else if (rest.endsWith('.')) {
    end = '.';
    rest = rest.slice(0, -1);
  }
  if (alertKind(text) === 'reaction') {
    // "… with Like." The reaction name is one or two words; a title can contain " with " too.
    const w = rest.match(/ with \S+(?: \S+)?$/);
    if (w) {
      end = w[0] + end;
      rest = rest.slice(0, -w[0].length);
    }
  }
  const m =
    rest.match(/^(.*?\bthe (?:thread|resource|media item|album|conversation|direct message))\s+(.+)$/) ??
    rest.match(/^(.*?\b(?:in|on))\s+(.+)$/);
  if (!m) return { actor: hasActor ? actor : '', middle: rest + end, target: '', end: '' };
  return { actor: hasActor ? actor : '', middle: `${m[1]} `, target: m[2], end };
}

/** About a direct message (a reaction, say): listed in Messages › Alerts, not in the Alerts tab. */
export const isMessageAlert = (a: { url?: string }) => /\/(?:direct-messages|conversations)\//.test(a.url ?? '');

/** Local calendar day as a sortable key. */
const dayKey = (ts: number) => {
  const d = new Date(ts * 1000);
  return d.getFullYear() * 10_000 + d.getMonth() * 100 + d.getDate();
};

/** "Today", "Yesterday", or a date ("Mon 3 Nov"). `ts` is Unix seconds. */
export function dayLabel(ts: number, words = { today: 'Today', yesterday: 'Yesterday' }, now = Date.now()) {
  const key = dayKey(ts);
  if (key === dayKey(now / 1000)) return words.today;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key === dayKey(y.getTime() / 1000)) return words.yesterday;
  const d = new Date(ts * 1000);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(!sameYear && { year: 'numeric' }),
  });
}

/** Consecutive items on the same local day, in the order given. Items without a date join the previous day. */
export function groupByDay<T>(items: T[], date: (x: T) => number | undefined) {
  const out: { key: number; ts: number; items: T[] }[] = [];
  for (const x of items) {
    const ts = date(x);
    const key = ts ? dayKey(ts) : (out.at(-1)?.key ?? 0);
    const last = out.at(-1);
    if (last && last.key === key) last.items.push(x);
    else out.push({ key, ts: ts ?? 0, items: [x] });
  }
  return out;
}
