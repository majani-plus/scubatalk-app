/** Compact age like the site's lists: "now", "4m", "2h", "3d", then a date. `ts` is Unix seconds. */
export function ago(ts: number | undefined, now = Date.now()): string {
  if (!ts) return '';
  const s = Math.max(0, Math.round(now / 1000 - ts));
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  const d = new Date(ts * 1000);
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    ...(s > 300 * 86400 && { year: 'numeric' }),
  });
}

/** "1,234" / "12.3K" for counts. */
export function count(n: number | undefined): string {
  if (n === undefined) return '';
  if (n < 10_000) return n.toLocaleString();
  return `${(n / 1000).toFixed(n < 100_000 ? 1 : 0)}K`;
}

/** Numeric id from a route param. */
export const idParam = (v: string | string[] | undefined) => Number(Array.isArray(v) ? v[0] : v) || 0;
