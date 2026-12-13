import { emojiView } from '../emoji';

test('smilies become Unicode, custom images stay images', () => {
  expect(emojiView(':)')).toEqual({ text: '🙂' });
  expect(emojiView('😀', 'https://cdn/x.png')).toEqual({ text: '😀' });
  expect(emojiView(':sbtinylogo:', '/community/styles/scubaboard/smilies/sbtinylogo.png')).toEqual({
    image: '/community/styles/scubaboard/smilies/sbtinylogo.png',
  });
  expect(emojiView(':weird:', 'data:image/gif;base64,R0')).toEqual({ text: ':weird:' });
});
