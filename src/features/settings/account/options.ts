type Option = { value: string; label: string };

/**
 * The site's profile selects start with an empty option (`value=""`): no answer, so the field isn't shown on the
 * profile. Name it `noAnswer`, or drop it where the site already offers its own "Not specified" (gender).
 */
export function nameBlankOption(options: readonly Option[], noAnswer: string): Option[] {
  const explicit = options.some((o) => o.value && o.label.trim().toLowerCase() === noAnswer.toLowerCase());
  return options.flatMap((o) => (o.value ? [o] : explicit ? [] : [{ ...o, label: noAnswer }]));
}
