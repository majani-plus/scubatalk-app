/** A label as typed: the site joins labels with ", ", so commas can't be part of one. */
export const cleanLabel = (text: string) => text.replace(/,/g, ' ').replace(/\s+/g, ' ').trim();

/** Add a typed label (cleaned, once, case-insensitively). Returns the list unchanged when there's nothing new. */
export function addLabel(labels: string[], text: string): string[] {
  const l = cleanLabel(text);
  if (!l || labels.some((x) => x.toLowerCase() === l.toLowerCase())) return labels;
  return [...labels, l];
}

/** Every label once, in first-seen order. */
export const mergeLabels = (...lists: string[][]) => [...new Set(lists.flat())];

/** The list shows your note in place of the post's start: don't print it twice. */
export const showSnippet = (b: { snippet: string; note?: string }) =>
  !!b.snippet && (!b.note || b.snippet.trim() !== b.note.trim());
