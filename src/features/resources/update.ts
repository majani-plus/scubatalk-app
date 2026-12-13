export type UpdateDraft = {
  mode: 'update' | 'version';
  title: string;
  message: string;
  version: string;
  source: 'file' | 'url';
  url: string;
  /** Uploaded version file, by attachment id. */
  fileId?: number;
};

export type UpdateProblem = 'title' | 'message' | 'version' | 'url' | 'file';

const isHttpUrl = (s: string) => /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(s.trim());

/**
 * What's missing before posting. An update needs a title and a message. A version needs a version string and a
 * file or download URL; its release notes (title + message) are optional but go together.
 */
export function updateProblem(d: UpdateDraft): UpdateProblem | undefined {
  const title = d.title.trim();
  const message = d.message.trim();
  if (d.mode === 'version') {
    if (!d.version.trim()) return 'version';
    if (d.source === 'url' && !isHttpUrl(d.url)) return 'url';
    if (d.source === 'file' && !d.fileId) return 'file';
    if (message && !title) return 'title';
    if (title && !message) return 'message';
    return undefined;
  }
  if (!title) return 'title';
  if (!message) return 'message';
  return undefined;
}
