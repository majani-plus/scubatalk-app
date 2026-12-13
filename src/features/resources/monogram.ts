/** Two-letter tile text from a resource title: "Deco planner sheet" → "DP", "Nitrox" → "NI". */
export function monogram(title: string): string {
  const [a = '', b] = title.match(/[\p{L}\p{N}]+/gu) ?? [];
  return (b ? a.slice(0, 1) + b.slice(0, 1) : a.slice(0, 2)).toUpperCase() || '?';
}
