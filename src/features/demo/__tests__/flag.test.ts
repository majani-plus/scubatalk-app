import { flagOn } from '../flag';

test('only 1, true or yes turns demo mode on', () => {
  for (const v of ['1', 'true', 'YES', ' yes ', 1, true]) expect(flagOn(v)).toBe(true);
  for (const v of ['0', 'false', 'NO', 'no', '', '2', 0, false, undefined, null]) expect(flagOn(v)).toBe(false);
});
