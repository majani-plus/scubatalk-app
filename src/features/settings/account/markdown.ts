import { type Block, type Inline, type Mark, markdownToHtml, parseContent, toPlainText } from 'scubatalk-sdk';

/**
 * Editor HTML (signature, "About you", a post or draft to edit) → Markdown that the SDK's `markdownToHtml` turns back
 * into the same content, so editing in the app keeps its links and formatting. `lossy` is true when something has no
 * Markdown form here (colour, underline, tables, named quotes, alignment); saving would drop that formatting.
 *
 * `siteQuotes` (posts and drafts): named quotes become `[QUOTE="name, post: 1, member: 2"]…[/QUOTE]`, the form
 * "Quote part" types, so the quote keeps its author and its link to the post. It's the converter that reads that
 * back (the composer's `messageHtml`), used for the round-trip check. A quote inside one stays a plain `>` quote.
 */
export function htmlToMarkdown(
  html: string,
  opts: { siteQuotes?: (md: string) => string } = {},
): { md: string; lossy: boolean } {
  // Inline styles (font size, face) and non-web links (mailto:) never reach the block tree, so check the HTML itself.
  const ctx: Ctx = { lossy: /\sstyle=|<font\b|\shref="(?!https?:)/i.test(html), siteQuotes: !!opts.siteQuotes };
  const tree = parseContent(html);
  const md = blocks(tree, ctx).trim();
  // Safety net for anything the serializer gets wrong: the Markdown must give back the same text and links.
  const back = (opts.siteQuotes ?? markdownToHtml)(md);
  if (fingerprint(parseContent(back)) !== fingerprint(tree)) ctx.lossy = true;
  return { md, lossy: ctx.lossy };
}

const fingerprint = (tree: Block[]) =>
  `${toPlainText(tree).replace(/\s+/g, ' ').trim()}|${JSON.stringify(tree).match(/"(?:href|src)":"[^"]*"/g)}`;

const web = (url: string) => /^https?:\/\//i.test(url);

type Ctx = { lossy: boolean; siteQuotes?: boolean };

const blocks = (list: Block[], ctx: Ctx): string =>
  list
    .map((b) => block(b, ctx))
    .filter((s) => s.trim())
    .join('\n\n');

const prefix = (s: string, p: string) => s.replace(/^/gm, p);

function block(b: Block, ctx: Ctx): string {
  switch (b.type) {
    case 'paragraph':
      if ((b.align && b.align !== 'left') || b.indent) ctx.lossy = true;
      return inlines(b.children, ctx);
    case 'heading': {
      const text = inlines(b.children, ctx);
      return text.trim() ? `${'#'.repeat(b.level - 1)} ${text}` : '';
    }
    case 'quote': {
      // A name with `"` or `]` would end the BBCode early: that quote stays plain.
      if (b.author && ctx.siteQuotes && !/["\]]/.test(b.author)) {
        const who = [b.author, b.postId && `post: ${b.postId}`, b.userId && `member: ${b.userId}`]
          .filter(Boolean)
          .join(', ');
        const inner = { ...ctx, siteQuotes: false };
        const body = blocks(b.children, inner);
        ctx.lossy ||= inner.lossy;
        return `[QUOTE="${who}"]\n${body}\n[/QUOTE]`;
      }
      if (b.author) ctx.lossy = true;
      return prefix(blocks(b.children, ctx), '> ');
    }
    case 'spoiler':
      if (b.title) ctx.lossy = true;
      return prefix(blocks(b.children, ctx), '|| ');
    case 'code':
      return `\`\`\`${b.language ?? ''}\n${b.code}\n\`\`\``;
    case 'list':
      return b.items
        .map((item, i) => {
          if (item.length > 1 || (item[0] && item[0].type !== 'paragraph')) ctx.lossy = true;
          return `${b.ordered ? `${i + 1}.` : '-'} ${blocks(item, ctx).replace(/\n+/g, ' ')}`;
        })
        .join('\n');
    case 'image':
      if (!web(b.src)) ctx.lossy = true;
      return `![${b.alt ?? ''}](${b.src})`;
    case 'embed':
    case 'unfurl':
      return b.url;
    case 'rule':
      return '---';
    default:
      ctx.lossy = true;
      return toPlainText([b]);
  }
}

/** Neighbouring text runs with the same marks are merged so bold text doesn't become `**a****b**`. */
function inlines(list: Inline[], ctx: Ctx): string {
  const runs: Inline[] = [];
  for (const n of list) {
    const last = runs.at(-1);
    if (
      n.type === 'text' &&
      last?.type === 'text' &&
      JSON.stringify(last.marks ?? []) === JSON.stringify(n.marks ?? [])
    )
      runs[runs.length - 1] = { ...last, text: last.text + n.text };
    else runs.push(n);
  }
  return runs.map((n) => inline(n, ctx)).join('');
}

function inline(n: Inline, ctx: Ctx): string {
  switch (n.type) {
    case 'break':
      return '\n';
    case 'mention':
      return `@${n.username}`;
    case 'emoji':
      return n.alt;
    case 'image':
      if (!web(n.src)) ctx.lossy = true;
      return `![${n.alt ?? ''}](${n.src})`;
    case 'text':
      return marked(n.text, n.marks ?? [], ctx);
  }
}

function marked(text: string, marks: Mark[], ctx: Ctx): string {
  let s = text;
  const has = (type: Mark['type']) => marks.some((m) => m.type === type);
  if (has('code')) s = `\`${s}\``;
  if (has('strike')) s = `~~${s}~~`;
  if (has('italic')) s = `*${s}*`;
  if (has('bold')) s = `**${s}**`;
  if (has('underline') || has('color')) ctx.lossy = true;
  const link = marks.find((m) => m.type === 'link');
  if (link && !web(link.href)) ctx.lossy = true;
  if (link) s = text === link.href ? link.href : `[${s}](${link.href})`;
  return s;
}
