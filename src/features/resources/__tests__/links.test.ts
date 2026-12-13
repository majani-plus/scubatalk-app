import { resolveLink } from 'scubatalk-client';
import { resourceRoute } from '../links';

test('a review link opens the resource at that review', () => {
  const t = resolveLink('https://scubaboard.com/community/resources/dive-kit.35/review/43/');
  expect(t.type === 'resource' && resourceRoute(t)).toEqual({
    pathname: '/resource/[id]',
    params: { id: 35, review: 43 },
  });
});

test('a plain resource link opens the resource', () => {
  expect(resourceRoute({ id: 35 })).toEqual({ pathname: '/resource/[id]', params: { id: 35 } });
});
