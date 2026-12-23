import type { InfiniteData } from '@tanstack/react-query';
import type { Conversation } from 'scubatalk-sdk';

export type ConversationPages = InfiniteData<Conversation>;

/**
 * The loaded pages with `fresh` ones put in: a page already loaded is replaced, the one right after the last loaded page
 * is added. A page further on only says how long the conversation is now, so a reader far back keeps their place.
 */
export function mergePages(data: ConversationPages | undefined, fresh: readonly Conversation[]): ConversationPages {
  const pages = [...(data?.pages ?? [])];
  const sorted = [...fresh].sort((a, b) => a.page - b.page);
  for (const f of sorted) {
    const at = pages.findIndex((p) => p.page === f.page);
    if (at >= 0) pages[at] = f;
    else if (!pages.length || pages.at(-1)!.page + 1 === f.page) pages.push(f);
  }
  const total = sorted.at(-1)?.totalPages;
  const last = pages.at(-1);
  if (total && last && last.totalPages !== total) pages[pages.length - 1] = { ...last, totalPages: total };
  return { pages, pageParams: pages.map((p) => p.page) };
}
