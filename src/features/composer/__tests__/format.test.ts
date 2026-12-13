import { linesPrefixed, spanAt, unprefixLines, unwrap } from '../markdown';

test('spanAt finds bold and italic around the cursor', () => {
  const s = 'say **hi** and *yo*\n**x**';
  expect(spanAt(s, { start: 7, end: 7 }, '**')).toEqual({ open: 4, close: 8 });
  expect(spanAt(s, { start: 7, end: 7 }, '*')).toBeNull();
  expect(spanAt(s, { start: 17, end: 17 }, '*')).toEqual({ open: 15, close: 18 });
  expect(spanAt(s, { start: 2, end: 2 }, '**')).toBeNull();
  // Pairs don't run across lines; an empty pair from the toolbar counts.
  expect(spanAt('**a\nb**', { start: 2, end: 2 }, '**')).toBeNull();
  expect(spanAt('a****', { start: 3, end: 3 }, '**')).toEqual({ open: 1, close: 3 });
});

test('unwrap and unprefix undo the toolbar', () => {
  const s = 'say **hi**';
  expect(unwrap(s, { start: 6, end: 8 }, { open: 4, close: 8 }, '**')).toEqual({
    text: 'say hi',
    selection: { start: 4, end: 6 },
  });
  expect(linesPrefixed('> a\n> b', { start: 0, end: 7 }, '> ')).toBe(true);
  expect(linesPrefixed('> a\nb', { start: 0, end: 5 }, '> ')).toBe(false);
  expect(unprefixLines('x\n- a\n- b', { start: 2, end: 9 }, '- ').text).toBe('x\na\nb');
});
