import { parseContent } from 'scubatalk-client';
import { quoteBBCode } from '@/features/thread/quote';
import { messageHtml } from '../markdown';

test('a typed BBCode quote is sent and previewed as the editor quote markup the site renders', () => {
  const md = `${quoteBBCode({ id: 10, author: { id: 3, name: 'Ann', url: '', extras: {} } }, 'deep **stop**')}I agree`;
  // The live-verified shape (a saved preview response): data-quote, data-source, data-attributes.
  expect(messageHtml(md)).toMatch(
    /^<blockquote data-quote="Ann" data-source="post: 10" data-attributes="member: 3"><p>deep <b>stop<\/b><\/p><\/blockquote>/,
  );
  const blocks = parseContent(messageHtml(md));
  expect(blocks[0]).toMatchObject({ type: 'quote', author: 'Ann', postId: 10, userId: 3 });
  expect(JSON.stringify(blocks[0])).toContain('stop');
  expect(JSON.stringify(blocks)).not.toContain('[QUOTE');
  expect(JSON.stringify(blocks.at(-1))).toContain('I agree');
  // A bare quote, and text with no quote at all.
  expect(parseContent(messageHtml('[quote]hi[/quote]'))[0]).toMatchObject({ type: 'quote' });
  expect(messageHtml('plain')).toBe('<p>plain</p>');
});
