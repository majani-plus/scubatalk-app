import { monogram } from '../monogram';

test('monogram', () => {
  expect(monogram('Deco planner sheet')).toBe('DP');
  expect(monogram('Gas blending tables')).toBe('GB');
  expect(monogram('Nitrox')).toBe('NI');
  expect(monogram('  "Bühlmann" – über GF ')).toBe('BÜ');
  expect(monogram('3D dive maps')).toBe('3D');
  expect(monogram('—')).toBe('?');
});
