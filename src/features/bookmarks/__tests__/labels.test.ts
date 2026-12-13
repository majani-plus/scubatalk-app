import { addLabel, cleanLabel, mergeLabels, showSnippet } from '../labels';

test('labels lose commas and repeat once', () => {
  expect(cleanLabel(' gear,  reviews ')).toBe('gear reviews');
  expect(addLabel(['Gear'], 'gear')).toEqual(['Gear']);
  expect(addLabel(['Gear'], ' , ')).toEqual(['Gear']);
  expect(addLabel(['Gear'], 'Trips, 2025')).toEqual(['Gear', 'Trips 2025']);
  expect(mergeLabels(['a', 'b'], ['b', 'c'])).toEqual(['a', 'b', 'c']);
});

test('the snippet hides when it is the note', () => {
  expect(showSnippet({ snippet: 'my note', note: 'my note ' })).toBe(false);
  expect(showSnippet({ snippet: 'post text' })).toBe(true);
  expect(showSnippet({ snippet: '', note: 'n' })).toBe(false);
});
