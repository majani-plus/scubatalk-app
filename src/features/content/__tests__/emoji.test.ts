import { parseContent } from 'scubatalk-client';
import { emojiView } from '../emoji';

test('smilies become Unicode, custom images stay images', () => {
  expect(emojiView(':)')).toEqual({ text: '🙂' });
  expect(emojiView('😀', 'https://cdn/x.png')).toEqual({ text: '😀' });
  expect(emojiView(':sbtinylogo:', '/community/styles/scubaboard/smilies/sbtinylogo.png')).toEqual({
    image: '/community/styles/scubaboard/smilies/sbtinylogo.png',
  });
  expect(emojiView(':weird:', 'data:image/gif;base64,R0')).toEqual({ text: ':weird:' });
});

// Build 12: a post that was only 🫪 (U+1FAEA "distorted face", Emoji 17.0) drew an empty box on Android.
// The site sends emoji as JoyPixels images with the character as alt: use the image for emoji newer than the font.
test('emoji newer than the system font use the site image; others stay text', () => {
  const joy = 'https://cdn.jsdelivr.net/joypixels/assets/11.0/png/unicode/64/1faea.png';
  const [para] = parseContent(
    `<img class="smilie smilie--emoji" alt="🫪" src="${joy}" title="Distorted face    :distorted_face:" data-shortname=":distorted_face:" width="64" height="64" />`,
  );
  const node = para.type === 'paragraph' ? para.children[0] : undefined;
  expect(node).toMatchObject({ type: 'emoji', alt: '🫪', src: joy });
  if (node?.type !== 'emoji') throw new Error('no emoji node');
  expect(emojiView(node.alt, node.src)).toEqual({ image: joy });
  // Without an image there's nothing better than the character.
  expect(emojiView('🫪')).toEqual({ text: '🫪' });
  expect(emojiView('🥲', 'https://cdn/1f972.png')).toEqual({ image: 'https://cdn/1f972.png' });
  expect(emojiView('🙂', 'https://cdn/1f642.png')).toEqual({ text: '🙂' });
  expect(emojiView('👍🏽', 'https://cdn/1f44d-1f3fd.png')).toEqual({ text: '👍🏽' });
});
