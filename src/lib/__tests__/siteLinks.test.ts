import { appPathFor } from '../siteLinks';

test('ScubaBoard URLs map to app paths', () => {
  expect(appPathFor('https://scubaboard.com/community/threads/gas-density.672070/')).toBe('/thread/672070');
  expect(appPathFor('https://scubaboard.com/community/members/divebuddy.123/')).toBe('/member/123');
  expect(appPathFor('https://example.com/x')).toBeNull();
});
