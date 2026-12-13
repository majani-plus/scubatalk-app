import type { Post } from 'scubatalk-client';

/** A site quote of part of a post: attributed and linked to it, as the site's own "Quote" makes. */
export function quoteBBCode(post: Pick<Post, 'id' | 'author'>, text: string): string {
  const name = post.author.name.replace(/["\]]/g, '');
  return `[QUOTE="${name}, post: ${post.id}, member: ${post.author.id}"]\n${text.trim()}\n[/QUOTE]\n\n`;
}

/** The composer's reply draft key for a thread (MMKV). */
export const replyDraftKey = (threadId: number) => `draft.reply.${threadId}`;

/** A saved composer draft has something written (opening the composer saves an empty one). */
export function hasDraft(saved: string | undefined): boolean {
  try {
    return !!(JSON.parse(saved ?? '{}') as { body?: string } | null)?.body?.trim();
  } catch {
    return false;
  }
}

/** The composer's saved draft (JSON `{ title?, body? }`) with `quote` added after what's already written. */
export function withQuote(saved: string | undefined, quote: string): string {
  let d: { body?: string } & Record<string, unknown> = {};
  try {
    d = JSON.parse(saved ?? '{}') ?? {};
  } catch {}
  const body = d.body?.trim() ? `${d.body.trimEnd()}\n\n${quote}` : quote;
  return JSON.stringify({ ...d, body });
}
