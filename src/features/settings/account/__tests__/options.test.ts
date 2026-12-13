import { nameBlankOption } from '../options';

const dives = [
  { value: '', label: '' },
  { value: 'none', label: 'None - Not Certified' },
  { value: '0_24', label: '0 - 24' },
];
const gender = [
  { value: '', label: '' },
  { value: 'not_specified', label: 'Not specified' },
  { value: 'male', label: 'Male' },
];

test('the blank site option gets a name', () => {
  expect(nameBlankOption(dives, 'Not specified')[0]).toEqual({ value: '', label: 'Not specified' });
  expect(nameBlankOption(dives, 'Not specified')).toHaveLength(3);
});

test('the blank option is dropped where the site has its own "Not specified"', () => {
  expect(nameBlankOption(gender, 'Not specified').map((o) => o.value)).toEqual(['not_specified', 'male']);
});

test('options without a blank are unchanged', () => {
  expect(nameBlankOption(dives.slice(1), 'Not specified')).toEqual(dives.slice(1));
});
