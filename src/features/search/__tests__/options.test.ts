import { searchQueryOptions } from '../queries';

jest.mock('expo-router', () => ({ useIsFocused: () => true, router: {} }));

test('searchQueryOptions drops empty filters', () => {
  expect(
    searchQueryOptions({ order: 'relevance', titleOnly: false, member: '  ', prefixIds: [], minReplies: 0, type: '' }),
  ).toEqual({ order: 'relevance' });
  expect(searchQueryOptions({ order: 'date', titleOnly: true, member: ' Bob ', forumId: 3, threadId: 9 })).toEqual({
    order: 'date',
    titleOnly: true,
    users: ['Bob'],
    forumIds: [3],
    threadId: 9,
  });
});

test('searchQueryOptions passes the sheet filters', () => {
  expect(
    searchQueryOptions({
      order: 'replies',
      forumId: 3,
      childForums: false,
      newerThan: '2024-01-02',
      prefixIds: [7],
      minReplies: 5,
      type: 'post',
    }),
  ).toEqual({
    order: 'replies',
    forumIds: [3],
    childForums: false,
    newerThan: '2024-01-02',
    prefixIds: [7],
    minReplies: 5,
    type: 'post',
  });
  // Sub-forums are the site's default: only "false" is sent.
  expect(searchQueryOptions({ order: 'relevance', forumId: 3, childForums: true })).toEqual({
    order: 'relevance',
    forumIds: [3],
  });
});
