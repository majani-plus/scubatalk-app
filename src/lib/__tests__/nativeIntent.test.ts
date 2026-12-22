import { redirectSystemPath } from '../../app/+native-intent';

test('external links reach read-only screens only', () => {
  const r = (path: string) => redirectSystemPath({ path, initial: true });
  expect(r('https://scubaboard.com/community/threads/x.672070/')).toBe('/thread/672070');
  expect(r('https://www.scubaboard.com/community/forums/x.12/')).toBe('/forum/12');
  expect(r('scubatalk://thread/5?post=9')).toBe('/thread/5?post=9');
  expect(r('/compose?mode=dm&id=1')).toBe('/');
  expect(r('scubatalk://report?post=1')).toBe('/');
  expect(r('scubatalk://web?url=https://scubaboard.com/register/')).toBe('/');
  expect(r('/spike?run=2')).toBe('/');
});

test('ScubaBoard pages without a screen open in the web sheet; others go home', () => {
  const r = (path: string) => redirectSystemPath({ path, initial: true });
  const help = 'https://scubaboard.com/community/help/terms/';
  expect(r(help)).toBe(`/web?purpose=browse&url=${encodeURIComponent(help)}`);
  expect(r('https://scubaboard.com/community/register/')).toBe('/');
  expect(r('https://scubaboard.com/community/register?x=1')).toBe('/');
  expect(r('https://scubaboard.com/community/register/connected-accounts/x')).toBe('/');
  expect(r('http://scubaboard.com/community/help/terms/')).toBe('/');
  expect(r('https://scubaboard.com.evil.example/community/help/')).toBe('/');
  expect(r('https://scubaboard.com/blog/')).toBe('/');
});
