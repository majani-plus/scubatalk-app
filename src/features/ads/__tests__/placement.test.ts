import type { Ad } from 'scubatalk-sdk';
import { adSize, isAdSlot, placeAds, takeTurns, withAds } from '../placement';

const ad = (name: string, position = 'container_header', url = `https://${name}.example/`, size = {}): Ad => ({
  position,
  url,
  imageUrl: `https://scubaboard.com/community/data/siropu/am/user/${name}.jpg`,
  countsViews: false,
  countsClicks: false,
  ...size,
});
const site = 'https://scubaboard.com/community';
const names = (ads: Ad[]) => ads.map((a) => a.imageUrl.match(/(\w+)\.jpg/)![1]);

test('one banner first, then the other banners and the tall ads; every ad is kept', () => {
  const p = placeAds([
    ad('dan'),
    ad('photo', 'container_content_above'),
    ad('orca', 'container_sidebar_above'),
    ad('center', 'x', undefined, { width: 160, height: 600 }),
    ad('orca', 'container_sidebar_below'),
  ]);
  expect(names(p.first)).toEqual(['dan']);
  expect(names(p.end)).toEqual(['photo', 'orca', 'center']);
});

test('a thread shows one of its two "Go Red" ads, after the advertisers', () => {
  const p = placeAds([
    ad('goredwide', 'thread_view_below_messages', `${site}/account/upgrades`),
    ad('dan'),
    ad('orca', 'container_sidebar_above'),
    ad('goredtall', 'container_sidebar_below', `${site}/account/upgrades`),
  ]);
  expect(names(p.first)).toEqual(['dan']);
  expect(names(p.end)).toEqual(['goredwide', 'orca']);
  expect(placeAds(undefined)).toEqual({ first: [], end: [] });
});

test("ScubaBoard's own tall ad only fills a place no advertiser has", () => {
  const red = ad('gored', 'container_sidebar_below', `${site}/account/upgrades`);
  const paid = ['a', 'b'].map((n) => ad(n, 'container_sidebar_above'));
  expect(names(placeAds([red, ...paid]).end)).toEqual(['a', 'b']);
  expect(names(placeAds([red, paid[0]]).end)).toEqual(['a', 'gored']);
});

test('an advertiser whose ad links to a forum on ScubaBoard keeps its turn', () => {
  const p = placeAds([
    ad('wyatt', 'container_sidebar_above', 'https://xf2.scubaboard.com/community/forums/cave-diving.45/'),
    ad('orca', 'container_sidebar_above'),
    ad('center', 'container_sidebar_below'),
    ad('gored', 'container_sidebar_below', `${site}/account/upgrades`),
  ]);
  expect(names(p.end)).toEqual(['wyatt', 'orca', 'center']);
});

test('lists: banner after three rows, tall ads after the last; none in an empty list', () => {
  const ads = [ad('dan'), ad('orca', 'container_sidebar_above')];
  const shape = (n: number) =>
    withAds(
      Array.from({ length: n }, (_, id) => ({ id })),
      ads,
      '1',
      1,
    ).map((x) => (isAdSlot(x) ? names(x.ads)[0] : x.id));
  expect(shape(5)).toEqual([0, 1, 2, 'dan', 3, 4, 'orca']);
  expect(shape(2)).toEqual([0, 1, 'dan', 'orca']);
  expect(shape(0)).toEqual([]);
});

test('sizes keep the whole ad in proportion', () => {
  expect(adSize({ width: 728, height: 90 }, 358, 0, 12)).toEqual({
    width: 358,
    height: 44,
  });
  expect(adSize({ width: 160, height: 600 }, 358, 2, 12)).toEqual({
    width: 160,
    height: 600,
  });
  expect(adSize({ width: 160, height: 600 }, 288, 2, 12)).toEqual({
    width: 138,
    height: 518,
  });
  expect(adSize({ width: 300, height: 250 }, 358, 0, 12)).toEqual({
    width: 300,
    height: 250,
  });
  expect(adSize({ width: 336, height: 280 }, 288, 0, 12)).toEqual({
    width: 288,
    height: 240,
  });
});

test('three tall ads take turns two at a time, with equal shares', () => {
  const three = ['a', 'b', 'c'].map((n) => ad(n, 'container_sidebar_above'));
  const turns = [0, 1, 2].map((n) => names(takeTurns(three, n)));
  expect(turns).toEqual([
    ['a', 'b'],
    ['c', 'a'],
    ['b', 'c'],
  ]);
  expect(names(takeTurns(three.slice(0, 2), 5))).toEqual(['a', 'b']);
});
