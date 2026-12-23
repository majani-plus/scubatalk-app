import { type LinkTarget, resolveLink } from 'scubatalk-sdk';

/** Map a ScubaBoard URL to an in-app path, or null when the app has no screen for it. */
export function appPathFor(url: string): string | null {
  const t: LinkTarget = resolveLink(url);
  switch (t.type) {
    case 'thread':
      return `/thread/${t.id}${t.postId ? `?post=${t.postId}` : t.page ? `?page=${t.page}` : ''}`;
    case 'post':
      return `/thread/0?post=${t.id}`;
    case 'forum':
      return `/forum/${t.id}`;
    case 'member':
      return `/member/${t.id}`;
    case 'conversation':
      return `/conversation/${t.id}`;
    case 'message':
      return `/conversation/0?message=${t.id}`;
    case 'media':
      return `/media/${t.id}`;
    case 'resource':
      return `/resource/${t.id}${t.reviewId ? `?review=${t.reviewId}` : ''}`;
    default:
      return null;
  }
}
