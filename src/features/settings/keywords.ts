// Same keys as src/features/safety/filters.ts (not exported there).
export const KEYWORDS_KEY = 'safety.keywords';
export const BLOCKED_KEY = 'safety.blocked';

/** "spoiler, Politics ,,spoiler" → ["spoiler", "Politics"]. */
export function parseKeywords(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(',')
    .map((k) => k.trim())
    .filter((k) => k && !seen.has(k.toLowerCase()) && seen.add(k.toLowerCase()));
}

/** Stored JSON array → "a, b" for the editor. Bad or missing data reads as empty. */
export function formatKeywords(raw: string | undefined): string {
  try {
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.join(', ') : '';
  } catch {
    return '';
  }
}
