import { countOf, type Shown, toDismiss } from '../shown';

const at = 'https://scubaboard.com/community';
const dm: Shown = { id: 'dm', url: `${at}/direct-messages/replies/6/`, body: 'walt replied.', group: 'Quarry' };
const liked: Shown = { id: 'liked', url: dm.url, body: 'walt reacted to your message with Like.', group: 'Quarry' };
const post: Shown = { id: 'post', url: `${at}/posts/9/`, body: 'walt replied.', group: 'Gas' };
const summary = (group: string): Shown => ({ id: `sum-${group}`, body: '', group, summary: true });

test('each notification belongs to one unread count', () => {
  expect([dm, liked, post, { id: 'x', body: 'New activity' }].map(countOf)).toEqual([
    'message',
    'alert',
    'alert',
    'unknown',
  ]);
});

test('a group summary goes only with the last notification under it', () => {
  const shown = [summary('Quarry'), dm, liked, summary('Gas'), post];
  expect(toDismiss(shown, (n) => n.id === 'dm')).toEqual(['dm']);
  expect(toDismiss(shown, (n) => n.group === 'Quarry')).toEqual(['dm', 'liked', 'sum-Quarry']);
  // The member swiped or tapped the only one away.
  expect(toDismiss([summary('Gas')], () => false)).toEqual(['sum-Gas']);
});
