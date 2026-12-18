import { db } from '@/sdk/client';
import { cachedPost, invalidateThread, patchPost } from '@/sdk/hooks';
import { queryClient } from '@/sdk/query';

/**
 * Save an edited post. The thread shows the new text at once (editor HTML renders as the post would), then the
 * site's own rendering from the save reply; a failed save puts the old text back and rethrows. The thread reloads
 * in the background either way (edit note, attachments). posts.edit runs the HTML through normalizeMessageHtml.
 */
export async function saveEdit(postId: number, html: string, opts: { attachmentHash?: string; thread?: number } = {}) {
  const refresh = () =>
    void (opts.thread ? invalidateThread(opts.thread) : queryClient.invalidateQueries({ queryKey: ['thread'] }));
  const before = cachedPost(postId)?.html;
  patchPost(postId, { html });
  try {
    const saved = await db.posts.edit(postId, html, { attachmentHash: opts.attachmentHash });
    if (saved?.html) patchPost(postId, { html: saved.html });
  } catch (e) {
    if (before !== undefined) patchPost(postId, { html: before });
    throw e;
  } finally {
    refresh();
  }
}
