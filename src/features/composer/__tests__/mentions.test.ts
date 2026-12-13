import { markdownToHtml } from 'scubatalk-client';
import { insertMention, mentionAt } from '../markdown';

const at = (text: string, i = text.length) => ({ start: i, end: i });

test('mentionAt finds the @word at the cursor', () => {
  expect(mentionAt('hi @ro', at('hi @ro'))).toEqual({ start: 3, query: 'ro' });
  expect(mentionAt('@ro', at('@ro'))).toEqual({ start: 0, query: 'ro' });
  expect(mentionAt('a@ro', at('a@ro'))).toBeNull(); // email-like
  expect(mentionAt('hi @ro there', at('hi @ro there'))).toBeNull();
  expect(mentionAt('hi @ro', { start: 3, end: 6 })).toBeNull(); // selection, not a cursor
});

test('insertMention replaces the @word and moves the cursor past it', () => {
  expect(insertMention('hi @ro, ok', { start: 6, end: 6 }, 'Alexa M')).toEqual({
    text: 'hi @Alexa M , ok',
    selection: { start: 12, end: 12 },
  });
});

test('mentions pass through markdownToHtml for the site to link', () => {
  expect(markdownToHtml('hi @dive_buddy_1 and @Some Name')).toBe('<p>hi @dive_buddy_1 and @Some Name</p>');
});
