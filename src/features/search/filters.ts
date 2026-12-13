import { ss } from './strings';

export type DatePreset = 'any' | 'day' | 'week' | 'month' | 'year' | 'custom';
export type SearchOrder = 'relevance' | 'date' | 'replies';

/** The Filters sheet's choices. Titles travel with ids so the chips can name them without the form. */
export type SearchFilters = {
  date: DatePreset;
  /** Newer than this day (YYYY-MM-DD), fixed when the filters are applied so the search key stays stable. */
  newerThan?: string;
  prefixes: { id: number; title: string }[];
  forum?: { id: number; title: string };
  /** Also search the forum's sub-forums (the site's default). */
  childForums: boolean;
  minReplies: number;
  order: SearchOrder;
  /** A content type from the form ("post", "resource", …); none = everything. */
  type?: { value: string; label: string };
};

export const NO_FILTERS: SearchFilters = {
  date: 'any',
  prefixes: [],
  childForums: true,
  minReplies: 0,
  order: 'relevance',
};

export const REPLY_STEPS = [0, 1, 5, 10, 25, 50] as const;

const pad = (n: number) => String(n).padStart(2, '0');
/** A local calendar day as the site's YYYY-MM-DD. */
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The newer-than day a preset means, counted back from `now`. */
export function presetDay(preset: Exclude<DatePreset, 'any' | 'custom'>, now = new Date()): string {
  const d = new Date(now);
  if (preset === 'day') d.setDate(d.getDate() - 1);
  else if (preset === 'week') d.setDate(d.getDate() - 7);
  else if (preset === 'month') d.setMonth(d.getMonth() - 1);
  else d.setFullYear(d.getFullYear() - 1);
  return isoDay(d);
}

/** A typed YYYY-MM-DD that is a real day and not in the future, or undefined. */
export function parseDay(text: string, now = new Date()): string | undefined {
  const m = text.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return undefined;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return undefined;
  if (date > now) return undefined;
  return isoDay(date);
}

/** Thread-only filters: with any of them the site searches threads, whatever the content type says. */
export const threadOnly = (f: SearchFilters) =>
  f.prefixes.length > 0 || !!f.forum || f.minReplies > 0 || f.order === 'replies';

/** Fix the date when applying: presets become a day counted from now. */
export function resolveDates(f: SearchFilters, now = new Date()): SearchFilters {
  if (f.date === 'any') return { ...f, newerThan: undefined };
  if (f.date === 'custom') return f;
  return { ...f, newerThan: presetDay(f.date, now) };
}

export type FilterKey = 'date' | 'type' | 'forum' | 'minReplies' | 'order' | `prefix:${number}`;

/** The applied filters as removable chips, in sheet order. Relevance (the default order) isn't one. */
export function filterChips(f: SearchFilters): { key: FilterKey; label: string }[] {
  const out: { key: FilterKey; label: string }[] = [];
  if (f.date !== 'any' && f.newerThan)
    out.push({ key: 'date', label: f.date === 'custom' ? ss.f.since(f.newerThan) : ss.f.dates[f.date] });
  if (f.type) out.push({ key: 'type', label: f.type.label });
  if (f.forum) out.push({ key: 'forum', label: ss.within(f.forum.title) });
  for (const p of f.prefixes) out.push({ key: `prefix:${p.id}`, label: p.title });
  if (f.minReplies > 0) out.push({ key: 'minReplies', label: ss.f.replies(f.minReplies) });
  if (f.order !== 'relevance') out.push({ key: 'order', label: ss.f.orders[f.order] });
  return out;
}

export function clearFilter(f: SearchFilters, key: FilterKey): SearchFilters {
  if (key === 'date') return { ...f, date: 'any', newerThan: undefined };
  if (key === 'type') return { ...f, type: undefined };
  if (key === 'forum') return { ...f, forum: undefined, childForums: true };
  if (key === 'minReplies') return { ...f, minReplies: 0 };
  if (key === 'order') return { ...f, order: 'relevance' };
  const id = Number(key.slice('prefix:'.length));
  return { ...f, prefixes: f.prefixes.filter((p) => p.id !== id) };
}
