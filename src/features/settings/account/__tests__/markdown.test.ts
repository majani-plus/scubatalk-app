import { markdownToHtml } from 'scubatalk-client';
import { htmlToMarkdown } from '../markdown';

test('signature Markdown survives a round trip through editor HTML', () => {
  const md = 'Safe diving, **Alex**\n[Dive Kit](https://example.com/kit) · *deco planner*\n\n- one\n- two';
  expect(htmlToMarkdown(markdownToHtml(md))).toEqual({ md, lossy: false });
  expect(htmlToMarkdown('')).toEqual({ md: '', lossy: false });
});

test('formatting Markdown cannot hold is flagged', () => {
  expect(htmlToMarkdown('<p><span style="color: #ff0000">red</span></p>').lossy).toBe(true);
  expect(htmlToMarkdown('<p><u>under</u></p>')).toEqual({ md: 'under', lossy: true });
});

test('a real signature keeps its link; styled or non-web content is flagged', () => {
  const real =
    'Find, compare &amp; book your next diving experience with DiverDoo.com <br />\n<a href="https://diverdoo.com/" target="_blank" class="link link--external" rel="nofollow ugc noopener">DiverDoo.com</a><br />\n<br />\nAsk me for special discounts on your next dive!';
  const r = htmlToMarkdown(real);
  expect(r.lossy).toBe(false);
  expect(r.md).toContain('[DiverDoo.com](https://diverdoo.com/)');
  expect(htmlToMarkdown('<p><span style="font-size: 18px">big</span></p>').lossy).toBe(true);
  expect(htmlToMarkdown('<p><a href="mailto:x@y.z">mail</a></p>').lossy).toBe(true);
  expect(htmlToMarkdown('<b><s>getting</s> <span style="color: red">GOT</span> a Kraken</b>').lossy).toBe(true);
});
