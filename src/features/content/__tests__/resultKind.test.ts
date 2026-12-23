import type { SearchResult } from 'scubatalk-sdk';
import { resultKind } from '../ResultKind';

// Only the naming is tested here; the look needs the native UI.
jest.mock('@/ui', () => ({}));
jest.mock('@/theme', () => ({ makeStyles: () => () => ({}) }));

const result = (kind: string, path: string) =>
  ({ kind, url: `https://scubaboard.com/community/${path}` }) as unknown as SearchResult;

test('direct messages are named; posts keep the site’s own label', () => {
  expect(resultKind(result('', 'direct-messages/replies/6/'))).toBe('Direct message');
  expect(resultKind(result('Post #3', 'threads/a.1/post-6'))).toBe('Post #3');
});
