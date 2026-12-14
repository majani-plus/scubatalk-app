import { flagOn } from '../flag';

test('only 1, true or yes turns demo mode on', () => {
  for (const v of ['1', 'true', 'YES', ' yes ', 1, true]) expect(flagOn(v)).toBe(true);
  for (const v of ['0', 'false', 'NO', 'no', '', '2', 0, false, undefined, null]) expect(flagOn(v)).toBe(false);
});

// The flag is read while the module loads: launched with `-scubatalkDemo 1` (iOS hands it over as "1"), it's on.
test.each([
  ['1', true],
  ['0', false],
  [undefined, false],
])('DEMO with launch argument %p is %p', (arg, on) => {
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: 'ios' }, Settings: { get: () => arg } }));
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh load of the module under the mock
    expect(require('../flag').DEMO).toBe(on);
  });
});
