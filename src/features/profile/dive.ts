/**
 * Dive-profile fields from the About tab. Only "Dive Classification" and "Years Certified" are confirmed
 * labels on ScubaBoard; the rest are matched loosely so renamed fields still get a sensible icon.
 */
export type DiveKind = 'diver' | 'years' | 'dives' | 'agency' | 'level' | 'rebreather' | 'equipment' | 'other';

const ORDER: DiveKind[] = ['diver', 'years', 'dives', 'agency', 'level', 'rebreather', 'equipment', 'other'];

/** Diving fields only; personal ones (birthday, gender, occupation) stay on the site. */
export const isDiveField = (label: string) => /dive|certif|agenc|level|rebreather|equipment|training/i.test(label);

export function diveKind(label: string): DiveKind {
  if (/agenc/i.test(label)) return 'agency';
  if (/classif|diver type/i.test(label)) return 'diver';
  if (/year|history|since/i.test(label)) return 'years';
  if (/level|training/i.test(label)) return 'level';
  if (/rebreather/i.test(label)) return 'rebreather';
  if (/equipment|gear/i.test(label)) return 'equipment';
  if (/dives|logged|range/i.test(label)) return 'dives';
  return 'other';
}

/** "PADI, TDI" → ["PADI", "TDI"]. ponytail: the site's separator is unverified, so split on any common one. */
export const splitAgencies = (v: string) =>
  v
    .split(/\s*[,;/|·•\n]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Dive fields from the About tab, in display order. */
export function diveFields(fields: Record<string, string>) {
  return Object.entries(fields)
    .filter(([k, v]) => isDiveField(k) && v.trim())
    .map(([label, value]) => ({ label, value: value.trim(), kind: diveKind(label) }))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
