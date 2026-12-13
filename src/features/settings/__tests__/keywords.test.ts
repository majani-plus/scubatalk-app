import { formatKeywords, parseKeywords } from '../keywords';

test('keyword editor round trip', () => {
  expect(parseKeywords(' spoiler, Politics ,,SPOILER, ')).toEqual(['spoiler', 'Politics']);
  expect(parseKeywords('')).toEqual([]);
  expect(formatKeywords(JSON.stringify(['a', 'b c']))).toBe('a, b c');
  expect(formatKeywords('not json')).toBe('');
  expect(formatKeywords(undefined)).toBe('');
});
