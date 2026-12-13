import { type Pending, unsettled } from '../pending';

const p = (key: string, status: Pending['status'], at = 1_000_000_000): Pending => ({
  key,
  text: key,
  html: key,
  at,
  after: 10,
  status,
});
const m = (id: number, author: number, date = 1_000_000) => ({ id, author: { id: author }, date });

test('sent messages settle against newer own messages, one each', () => {
  const list = [p('a', 'sent'), p('b', 'unknown'), p('c', 'sending')];
  expect(unsettled(list, [], 1).map((x) => x.key)).toEqual(['a', 'b', 'c']);
  // One new message of mine settles the oldest sent one only.
  expect(unsettled(list, [m(5, 1), m(11, 1)], 1).map((x) => x.key)).toEqual(['b', 'c']);
  expect(unsettled(list, [m(11, 1), m(12, 1)], 1).map((x) => x.key)).toEqual(['c']);
  // Someone else's message, or an old one of mine loaded later, doesn't.
  expect(unsettled(list, [m(11, 2), m(13, 1, 1_000_000 - 3600)], 1)).toHaveLength(3);
});
