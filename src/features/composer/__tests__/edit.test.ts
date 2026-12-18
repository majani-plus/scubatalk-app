import { parseContent } from 'scubatalk-sdk';
import { messageHtml } from '@/features/composer/markdown';
import { htmlToMarkdown } from '@/features/settings/account/markdown';

// Edit mode loads a post's editor HTML as Markdown; anything it can't round-trip must warn before saving.
test('plain formatting edits losslessly', () => {
  const r = htmlToMarkdown(
    '<p>Hello <b>reef</b> and <a href="https://example.com/page">a link</a></p><p><br></p><p>Bye</p>',
  );
  expect(r.lossy).toBe(false);
  expect(r.md).toContain('**reef**');
  expect(r.md).toContain('[a link](https://example.com/page)');
});

// The shape the site's editor uses for a quote (as `posts/{id}/quote` returns it, checked live 2026-12-18).
const quoted =
  '<blockquote data-quote="member1" data-source="post: 345" data-attributes="member: 1001"><p>Original words</p></blockquote><p></p><p>My reply</p>';

test('a named quote in a post keeps its author and post link through an edit', () => {
  const r = htmlToMarkdown(quoted, { siteQuotes: messageHtml });
  expect(r.lossy).toBe(false);
  expect(r.md).toBe('[QUOTE="member1, post: 345, member: 1001"]\nOriginal words\n[/QUOTE]\n\nMy reply');
  const [quote, reply] = parseContent(messageHtml(r.md));
  expect(quote).toMatchObject({ type: 'quote', author: 'member1', postId: 345, userId: 1001 });
  expect(reply).toMatchObject({ type: 'paragraph' });
});

test('a quote with only a name keeps the name', () => {
  const r = htmlToMarkdown('<blockquote data-quote="member1"><p>Words</p></blockquote>', { siteQuotes: messageHtml });
  expect(r).toEqual({ md: '[QUOTE="member1"]\nWords\n[/QUOTE]', lossy: false });
});

test('signatures and profiles still flag named quotes (no BBCode there)', () => {
  expect(htmlToMarkdown(quoted).lossy).toBe(true);
});

test('a quote inside a quote stays plain and warns', () => {
  const nested =
    '<blockquote data-quote="member1" data-source="post: 345"><blockquote data-quote="member2" data-source="post: 344"><p>Older</p></blockquote><p>Newer</p></blockquote>';
  const r = htmlToMarkdown(nested, { siteQuotes: messageHtml });
  expect(r.md).toBe('[QUOTE="member1, post: 345"]\n> Older\n\nNewer\n[/QUOTE]');
  expect(r.lossy).toBe(true);
});

test('an author name that would break the BBCode stays a plain quote', () => {
  const r = htmlToMarkdown('<blockquote data-quote="a]b" data-source="post: 9"><p>x</p></blockquote>', {
    siteQuotes: messageHtml,
  });
  expect(r).toEqual({ md: '> x', lossy: true });
});
