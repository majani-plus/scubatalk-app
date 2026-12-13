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

export function emojiView(alt: string, src?: string): EmojiView {
  if (/[^\u0000-\u007f]/.test(alt)) return { text: alt };
  const mapped = SMILIES[alt] ?? SMILIES[alt.toLowerCase()];
  if (mapped) return { text: mapped };
  // Custom smilie images (site logos etc.); data: URIs are sprite placeholders with nothing to show.
  if (src && /^https?:|^\//.test(src)) return { image: src };
  return { text: alt };
}
