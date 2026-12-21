import { markdownToHtml } from 'scubatalk-sdk';

/** Toolbar edits on a Markdown string. Each returns the new text and the new selection. */
export type Sel = { start: number; end: number };
export type Edit = { text: string; selection: Sel };

/** Wrap the selection (or insert an empty pair and put the cursor inside). */
export function wrap(text: string, sel: Sel, left: string, right = left): Edit {
  const picked = text.slice(sel.start, sel.end);
  const out = text.slice(0, sel.start) + left + picked + right + text.slice(sel.end);
  const start = sel.start + left.length;
  return { text: out, selection: { start, end: start + picked.length } };
}

/** Prefix every selected line (quote "> ", list "- "). */
export function prefixLines(text: string, sel: Sel, prefix: string): Edit {
  const lineStart = text.lastIndexOf('\n', sel.start - 1) + 1;
  const block = text.slice(lineStart, sel.end);
  const prefixed = block
    .split('\n')
    .map((l) => prefix + l)
    .join('\n');
  const out = text.slice(0, lineStart) + prefixed + text.slice(sel.end);
  const end = lineStart + prefixed.length;
  return { text: out, selection: { start: end, end } };
}

/**
 * Markdown link around the selection: [text](url), with the `url` placeholder selected so a pasted address
 * replaces it (a cursor after "https://" would make pasting "https://…" read "https://https://…").
 */
export function link(text: string, sel: Sel, url: string): Edit {
  const label = text.slice(sel.start, sel.end) || url;
  const md = `[${label}](${url})`;
  const out = text.slice(0, sel.start) + md + text.slice(sel.end);
  const start = sel.start + label.length + 3;
  return { text: out, selection: { start, end: start + url.length } };
}

/** Insert at the cursor (mentions). */
export function insert(text: string, sel: Sel, s: string): Edit {
  const out = text.slice(0, sel.start) + s + text.slice(sel.end);
  const end = sel.start + s.length;
  return { text: out, selection: { start: end, end } };
}

/** The `@word` being typed at a collapsed cursor: where its `@` is and what follows it. */
export function mentionAt(text: string, sel: Sel): { start: number; query: string } | null {
  if (sel.start !== sel.end) return null;
  const m = text.slice(0, sel.start).match(/(?:^|\s)@([^\s@]*)$/);
  return m ? { start: sel.start - m[1].length - 1, query: m[1] } : null;
}

/** Replace the `@word` at the cursor with `@name ` and put the cursor after it. */
export function insertMention(text: string, sel: Sel, name: string): Edit {
  const at = mentionAt(text, sel);
  if (!at) return { text, selection: sel };
  const md = `@${name} `;
  const end = at.start + md.length;
  return { text: text.slice(0, at.start) + md + text.slice(sel.start), selection: { start: end, end } };
}

/** "Nitrox, deco ,  " → ["nitrox", "deco"]: the site's tags are comma-separated and lower-case. */
export const splitTags = (text: string) => [
  ...new Set(
    text
      .split(',')
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean),
  ),
];

/**
 * The `**…**` (bold) or `*…*` (italic) pair around the selection on its line, if any: the toolbar shows it
 * as on and a second tap takes it off. `open`/`close` are the markers' offsets in `text`.
 */
export function spanAt(text: string, sel: Sel, mark: '**' | '*'): { open: number; close: number } | null {
  const from = text.lastIndexOf('\n', sel.start - 1) + 1;
  const nl = text.indexOf('\n', sel.start);
  const to = nl < 0 ? text.length : nl;
  if (sel.end > to) return null;
  const at: number[] = [];
  for (let i = from; i < to; ) {
    const n = text.startsWith('**', i) ? 2 : text[i] === '*' ? 1 : 0;
    if (n === mark.length) at.push(i);
    i += n || 1;
  }
  for (let k = 0; k + 1 < at.length; k += 2)
    if (sel.start >= at[k] + mark.length && sel.end <= at[k + 1]) return { open: at[k], close: at[k + 1] };
  return null;
}

/** Remove a `spanAt` pair, keeping the selection on the same characters. */
export function unwrap(text: string, sel: Sel, span: { open: number; close: number }, mark: string): Edit {
  const n = mark.length;
  const out = text.slice(0, span.open) + text.slice(span.open + n, span.close) + text.slice(span.close + n);
  return { text: out, selection: { start: sel.start - n, end: sel.end - n } };
}

/** Every selected line starts with `prefix` (quote "> ", list "- "). */
export function linesPrefixed(text: string, sel: Sel, prefix: string): boolean {
  const lineStart = text.lastIndexOf('\n', sel.start - 1) + 1;
  return text
    .slice(lineStart, sel.end)
    .split('\n')
    .every((l) => l.startsWith(prefix));
}

/** Take `prefix` off every selected line (the second tap on quote or list). */
export function unprefixLines(text: string, sel: Sel, prefix: string): Edit {
  const lineStart = text.lastIndexOf('\n', sel.start - 1) + 1;
  const block = text.slice(lineStart, sel.end);
  const out = block
    .split('\n')
    .map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : l))
    .join('\n');
  const end = lineStart + out.length;
  return { text: text.slice(0, lineStart) + out + text.slice(sel.end), selection: { start: end, end } };
}

const QUOTE = /\[QUOTE(?:="?([^\]"]*)"?)?\]\s*([\s\S]*?)\s*\[\/QUOTE\]/gi;
const attr = (v: string) => v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * The message as editor HTML, for the preview and for sending: `markdownToHtml`, except that site quotes
 * typed as BBCode ("Quote part of this post" makes `[QUOTE="name, post: 1, member: 2"]…[/QUOTE]`) become
 * `<blockquote data-quote data-source data-attributes>`, the editor's own quote markup. The site renders that
 * as an attributed quote linked to the post (checked live through the site's preview)
 * preview-formatting.json); BBCode typed into editor HTML hasn't been.
 */
export function messageHtml(md: string): string {
  const out: string[] = [];
  let at = 0;
  for (const m of md.matchAll(QUOTE)) {
    out.push(markdownToHtml(md.slice(at, m.index)));
    const [, who = '', inner] = m;
    const [, name, post, member] = who.match(/^(.*?)(?:,\s*post:\s*(\d+))?(?:,\s*member:\s*(\d+))?\s*$/) ?? [];
    const attrs = [
      name?.trim() && `data-quote="${attr(name.trim())}"`,
      post && `data-source="post: ${post}"`,
      member && `data-attributes="member: ${member}"`,
    ].filter(Boolean);
    out.push(`<blockquote${attrs.map((a) => ` ${a}`).join('')}>${markdownToHtml(inner)}</blockquote>`);
    at = m.index + m[0].length;
  }
  out.push(markdownToHtml(md.slice(at)));
  return out.filter(Boolean).join('');
}
