export type Segment = { text: string; match: boolean };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Split `text` into runs that match a search term (case-insensitive) and runs that don't. */
export function splitHighlights(text: string, query: string): Segment[] {
  const terms = query
    .split(/\s+/)
    .map((w) => w.replace(/^[-+"']+|["']+$/g, ''))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escape);
  if (!terms.length) return [{ text, match: false }];
  // A capture group keeps the matches in split's output, at odd indices.
  return text
    .split(new RegExp(`(${terms.join('|')})`, 'gi'))
    .map((t, i) => ({ text: t, match: i % 2 === 1 }))
    .filter((x) => x.text);
}
