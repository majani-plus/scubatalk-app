/**
 * A conversation title from its first message, since XenForo requires one: the first non-empty line,
 * with Markdown markers dropped, cut at a word near `max` characters. `fallback` when there's no text
 * (e.g. "Chat with Ann, Bob"), cut the same way. Always trimmed: `messages.start` verifies by exact title.
 */
export function deriveTitle(body: string, fallback: string, max = 60): string {
  const line =
    body
      .split('\n')
      .map((l) =>
        l
          .replace(/^\s*(?:>\s?|[-*+]\s+|\d+\.\s+|#+\s+)+/, '')
          .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/\*+|`+|~~/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .find(Boolean) ?? '';
  return clip(line || fallback.replace(/\s+/g, ' ').trim(), max);
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
