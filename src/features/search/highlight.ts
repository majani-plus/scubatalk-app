export type Segment = { text: string; match: boolean };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A letter (any cased script) or a digit. */
const isWordChar = (c: string | undefined) => !!c && (c.toLowerCase() !== c.toUpperCase() || /\d/.test(c));

/**
 * Split `text` into runs that match a search term (case-insensitive) and runs that don't. Terms match at word
 * starts only, so "in" lights up "Inside" but not "within".
 */
export function splitHighlights(text: string, query: string): Segment[] {
  const terms = query
    .split(/\s+/)
    .map((w) => w.replace(/^[-+"']+|["']+$/g, ''))
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escape);
  if (!terms.length) return [{ text, match: false }];
  const out: Segment[] = [];
  // A capture group keeps the matches in split's output, at odd indices.
  text.split(new RegExp(`(${terms.join('|')})`, 'gi')).forEach((t, i) => {
    if (!t) return;
    const prev = out.at(-1);
    const match = i % 2 === 1 && !isWordChar(prev?.text.at(-1));
    if (prev && prev.match === match) prev.text += t;
    else out.push({ text: t, match });
  });
  return out;
}
