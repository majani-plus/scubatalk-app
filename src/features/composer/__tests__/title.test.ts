import { deriveTitle } from '../title';

test('first line, markdown stripped', () => {
  expect(deriveTitle('\n  **Hi** there, _scuba_steve_\nsecond line', 'x')).toBe('Hi there, _scuba_steve_');
  expect(deriveTitle('> quoted [link](https://a.b) `code`', 'x')).toBe('quoted link code');
  expect(deriveTitle('- item one', 'x')).toBe('item one');
});

test('cuts at a word near the limit', () => {
  const t = deriveTitle('Is anyone diving the Blue Hole in Dahab this October with a rebreather?', 'x');
  expect(t).toBe('Is anyone diving the Blue Hole in Dahab this October with…');
  expect(t.length).toBeLessThanOrEqual(60);
  expect(deriveTitle('a'.repeat(80), 'x')).toBe(`${'a'.repeat(59)}…`);
});

test('fallback when there is no text', () => {
  expect(deriveTitle('  \n ** ', ' Chat with  Ann, Bob ')).toBe('Chat with Ann, Bob');
});
