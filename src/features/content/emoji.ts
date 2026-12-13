/**
 * XenForo smilies arrive as `:)`-style shortcodes (sprite images we can't draw) or as images with
 * a Unicode `alt`. Show Unicode where we can, the site's image for custom smilies, else the code.
 */
const SMILIES: Record<string, string> = {
  ':)': '🙂',
  ':-)': '🙂',
  ':(': '🙁',
  ':-(': '🙁',
  ';)': '😉',
  ';-)': '😉',
  ':D': '😀',
  ':-D': '😀',
  ':p': '😛',
  ':P': '😛',
  ':-p': '😛',
  ':o': '😮',
  ':O': '😮',
  ':eek:': '😮',
  ':mad:': '😠',
  ':rolleyes:': '🙄',
  ':cool:': '😎',
  ':confused:': '😕',
  ':giggle:': '🤭',
  ':LOL:': '😂',
  ':lol:': '😂',
  ':ROFLMAO:': '🤣',
  ':rofl:': '🤣',
  ':unsure:': '🤨',
  ':sick:': '🤢',
  ':whistle:': '😗',
  ':geek:': '🤓',
  ':coffee:': '☕',
  ':love:': '😍',
  ':cry:': '😢',
  ':sneaky:': '😏',
  ':cautious:': '🤨',
  ':censored:': '🤬',
  ':devilish:': '😈',
  ':oops:': '😳',
  ':sleep:': '😴',
  ':poop:': '💩',
  ':alien:': '👽',
  ':thumbsup:': '👍',
  ':thumbsdown:': '👎',
  ':shock:': '😲',
  ':(:': '🙁',
  ':wink:': '😉',
  ':smile:': '🙂',
  ':biggrin:': '😀',
};

export type EmojiView = { text: string } | { image: string };

/**
 * Emoji from Emoji 13.0 (2020) on, which older system fonts draw as an empty box ("tofu"; e.g. 🫪, Emoji 17.0,
 * on Android 16). Almost all of them are in Symbols and Pictographs Extended-A (U+1FA70–1FAFF); the rest are
 * listed. ponytail: a codepoint heuristic, not a per-OS emoji-version table; extend it when a newer emoji
 * lands outside these.
 */
const NEW_EMOJI =
  /[\u{1FA70}-\u{1FAFF}\u{1F6D5}-\u{1F6DF}\u{1F6FB}\u{1F6FC}\u{1F7F0}\u{1F90C}\u{1F972}\u{1F977}-\u{1F979}\u{1F9A3}\u{1F9A4}\u{1F9AB}-\u{1F9AD}\u{1F9CB}\u{1F9CC}]/u;

export function emojiView(alt: string, src?: string): EmojiView {
  // Custom smilie images (site logos etc.) and the site's emoji images; data: URIs are sprite placeholders.
  const image = src && /^https?:|^\//.test(src) ? src : undefined;
  // Unicode emoji draw as text, except ones the font may lack: those use the site's image when there is one.
  if (/[^\u0000-\u007f]/.test(alt)) return image && NEW_EMOJI.test(alt) ? { image } : { text: alt };
  const mapped = SMILIES[alt] ?? SMILIES[alt.toLowerCase()];
  if (mapped) return { text: mapped };
  if (image) return { image };
  return { text: alt };
}
