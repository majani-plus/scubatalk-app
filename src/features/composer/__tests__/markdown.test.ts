import { link, prefixLines, splitTags, wrap } from '../markdown';

test('toolbar edits', () => {
  expect(wrap('hello world', { start: 6, end: 11 }, '**')).toEqual({
    text: 'hello **world**',
    selection: { start: 8, end: 13 },
  });
  expect(wrap('ab', { start: 1, end: 1 }, '*').text).toBe('a**b');
  expect(prefixLines('one\ntwo', { start: 0, end: 7 }, '> ').text).toBe('> one\n> two');
  expect(prefixLines('x\none', { start: 3, end: 3 }, '- ').text).toBe('x\n- one');
  expect(link('see docs', { start: 4, end: 8 }, 'https://a.b').text).toBe('see [docs](https://a.b)');
  // The address placeholder is selected, so pasting a link replaces it.
  const e = link('see docs now', { start: 4, end: 8 }, 'https://');
  expect(e.text.slice(e.selection.start, e.selection.end)).toBe('https://');
  expect(e.text).toBe('see [docs](https://) now');
});

test('splitTags', () => {
  expect(splitTags(' Nitrox, deco ,, nitrox ,  ')).toEqual(['nitrox', 'deco']);
  expect(splitTags('')).toEqual([]);
});
