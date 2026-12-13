/** A hint only; the site enforces its own rules. */
export function passwordStrength(pw: string): 'weak' | 'fair' | 'strong' {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((r) => r.test(pw)).length;
  if (pw.length < 8) return 'weak';
  return pw.length >= 16 || (pw.length >= 12 && kinds >= 3) ? 'strong' : 'fair';
}
