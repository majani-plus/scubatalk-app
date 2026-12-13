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

test('a named quote is flagged lossy', () => {
  const html =
    '<blockquote data-attributes="member: 12" data-quote="Pisa" data-source="post: 345"><p>Original words</p></blockquote><p>My reply</p>';
  expect(htmlToMarkdown(html).lossy).toBe(true);
});
