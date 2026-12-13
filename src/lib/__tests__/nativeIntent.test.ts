import { redirectSystemPath } from '../../app/+native-intent';

test('external links reach read-only screens only', () => {
  const r = (path: string) => redirectSystemPath({ path, initial: true });
  expect(r('https://scubaboard.com/community/threads/x.672070/')).toBe('/thread/672070');
  expect(r('scubatalk://thread/5?post=9')).toBe('/thread/5?post=9');
  expect(r('/compose?mode=dm&id=1')).toBe('/');
  expect(r('scubatalk://report?post=1')).toBe('/');
  expect(r('scubatalk://web?url=https://scubaboard.com/register/')).toBe('/');
  expect(r('/spike?run=2')).toBe('/');
});
