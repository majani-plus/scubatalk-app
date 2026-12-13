import { diveFields, splitAgencies } from '../dive';

test('diveFields keeps diving fields, drops personal ones, orders and tags them', () => {
  const f = diveFields({
    Birthday: 'x',
    Gender: 'x',
    Occupation: 'x',
    'Certification Agencies': 'PADI, TDI',
    'Years Certified': 'Ten Or More Years',
    'Dive Classification': 'Experienced Diver',
    'Certification Level': 'Advanced Nitrox',
    'Empty dive field': '  ',
  });
  expect(f.map((x) => [x.label, x.kind])).toEqual([
    ['Dive Classification', 'diver'],
    ['Years Certified', 'years'],
    ['Certification Agencies', 'agency'],
    ['Certification Level', 'level'],
  ]);
});

test('splitAgencies', () => {
  expect(splitAgencies('PADI, TDI; SSI / GUE')).toEqual(['PADI', 'TDI', 'SSI', 'GUE']);
  expect(splitAgencies('NAUI')).toEqual(['NAUI']);
});
