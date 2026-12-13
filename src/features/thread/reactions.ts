import type { Post, ReactionCount, ReactionEntry } from 'scubatalk-client';
import { reactions as tokenReactions } from '@/theme/tokens';

export type ReactionChoice = { id: number; title: string; color: string; imageUrl: string };

/** ScubaBoard's reaction ids, by token (from the site's picker: Sadness is 8, Confusing 6, Disagree 7). */
const SITE_IDS: Record<(typeof tokenReactions)[number]['id'], number> = {
  like: 1,
  brilliant: 2,
  bullseye: 3,
  thanks: 4,
  funny: 5,
  confusing: 6,
  disagree: 7,
  sadness: 8,
};

/**
 * The site's reaction art: `styles/scubaboard/reactions/<token id>{32,64}x64.png`. Always the 64px file,
 * so a 36pt icon on a 3x screen isn't an upscaled 32px one.
 */
const sharp = (url: string) => url.replace(/32x32(\.\w+)$/, '64x64$1');
const builtIn = (baseUrl: string, tok: string) => `${baseUrl}/styles/scubaboard/reactions/${tok}64x64.png`;

/**
 * All 8 ScubaBoard reactions in token order. Ids, titles and images come from the site when it lists them
 * (matched by title, else by the known id); colours always from tokens.
 */
export function mergeReactions(
  site: readonly { id: number; title: string; imageUrl?: string }[],
  baseUrl = 'https://scubaboard.com/community',
): ReactionChoice[] {
  return tokenReactions.map((tok) => {
    const known = SITE_IDS[tok.id];
    const hit = site.find((r) => r.title.toLowerCase() === tok.label.toLowerCase()) ?? site.find((r) => r.id === known);
    return {
      id: hit?.id ?? known,
      title: hit?.title ?? tok.label,
      color: tok.color,
      imageUrl: hit?.imageUrl ? sharp(hit.imageUrl) : builtIn(baseUrl, tok.id),
    };
  });
}

/**
 * Who-reacted filter chips: each reaction type with its count. The site's per-type totals (`posts.reactions().counts`)
 * when it gave them, else counted from the entries loaded so far; first-seen order either way.
 */
export function reactionCounts(entries: readonly ReactionEntry[], site: readonly ReactionCount[] = []) {
  const title = (id: number) => entries.find((e) => e.reaction.id === id)?.reaction.title ?? '';
  if (site.length)
    return site.filter((c) => c.count > 0).map((c) => ({ id: c.reactionId, title: title(c.reactionId), n: c.count }));
  const m = new Map<number, { id: number; title: string; n: number }>();
  for (const e of entries) {
    const c = m.get(e.reaction.id) ?? { id: e.reaction.id, title: e.reaction.title, n: 0 };
    c.n++;
    m.set(e.reaction.id, c);
  }
  return [...m.values()];
}

/**
 * How many people reacted, from the site's summary line: "jborg" → 1, "jborg and Pisa" → 2,
 * "You, jborg and 3 others" → 5. 0 when there's no line.
 */
export function reactionTotal(text: string | undefined): number {
  const t = text?.trim();
  if (!t) return 0;
  const m = t.match(/^(.*)\s+and\s+([\d,.]+)\s+others?$/i);
  if (m) return m[1].split(',').filter((x) => x.trim()).length + Number(m[2].replace(/[,.]/g, ''));
  const parts = t.split(/\s+and\s+/i);
  return parts.length === 1 ? 1 : parts[0].split(',').filter((x) => x.trim()).length + 1;
}

/**
 * The footer summary for a post: reaction types shown (the site's top types, plus yours) and the total,
 * corrected for a reaction you added or removed since the page loaded (the site's line still says "You").
 */
export function reactionSummary(post: Pick<Post, 'reactions' | 'reactionsText' | 'myReactionId'>) {
  const hadMine = /^you\b/i.test(post.reactionsText?.trim() ?? '');
  const mine = post.myReactionId;
  const total = Math.max(0, reactionTotal(post.reactionsText) - (hadMine ? 1 : 0) + (mine ? 1 : 0));
  const ids = post.reactions.map((r) => r.id);
  if (mine && !ids.includes(mine)) ids.unshift(mine);
  // Only your reaction was there, and you took it back.
  return { ids: total ? ids : [], total };
}
