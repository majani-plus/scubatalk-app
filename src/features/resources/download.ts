import { fetch } from 'expo/fetch';
import { Directory, File, Paths } from 'expo-file-system';
import { USER_AGENT } from '@/sdk/client';

/** What the site answered for a download link, before any of the body is read. */
export type DownloadStart =
  /** A page (a version with several files, a login wall): show it in the web view. */
  | { kind: 'page' }
  /** A file: ask first, then `save` it or `cancel`. */
  | {
      kind: 'file';
      name: string;
      /** Bytes, when the site says (Content-Length). */
      size?: number;
      type?: string;
      /** Streams the body to the cache. Rejects when cancelled; the partial file is removed. */
      save(onProgress: (received: number) => void): Promise<File>;
      cancel(): void;
    };

/**
 * ScubaBoard's server refuses quick repeats of one address with a bare 403. The SDK spaces its own requests; wait this
 * out before opening a link it (or `startSiteDownload`) has just opened.
 */
export const beforeReopening = () => new Promise<void>((resolve) => setTimeout(resolve, 1200));

/**
 * Opens a ScubaBoard download link over the app's own network stack (expo/fetch: the app's cookies, and
 * IPv4 first, src/lib/network.ts) and stops at the headers, so the member sees the file's name and size
 * before anything downloads.
 */
export async function startSiteDownload(url: string): Promise<DownloadStart> {
  const abort = new AbortController();
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: abort.signal });
  const type = res.headers.get('content-type') ?? '';
  // The site's own page explains a login wall or a missing permission better than an error can.
  if (type.includes('text/html')) {
    abort.abort();
    return { kind: 'page' };
  }
  if (!res.ok || !res.body) {
    abort.abort();
    throw new Error(`ScubaBoard answered ${res.status}`);
  }
  const length = Number(res.headers.get('content-length'));
  const name = downloadName(res.headers.get('content-disposition'), res.url || url);
  const body = res.body;
  return {
    kind: 'file',
    name,
    size: length > 0 ? length : undefined,
    type: type.split(';')[0] || undefined,
    cancel: () => abort.abort(),
    async save(onProgress) {
      const dir = new Directory(Paths.cache, 'downloads');
      dir.create({ intermediates: true, idempotent: true });
      const file = new File(dir, name);
      if (file.exists) file.delete();
      file.create();
      const handle = file.open();
      const reader = body.getReader();
      let received = 0;
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          await handle.writeBytes(value);
          received += value.length;
          onProgress(received);
        }
      } catch (e) {
        handle.close();
        if (file.exists) file.delete();
        throw e;
      }
      handle.close();
      return file;
    },
  };
}

/** "2.0 MB", "340 KB", "12 bytes". Decimal units, as the iOS and Android share sheets show them. */
export function formatSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  if (bytes < 1e6) return `${Math.round(bytes / 1000)} KB`;
  const mb = bytes / 1e6;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/** The file name from Content-Disposition, else the URL's last segment; safe as a single path segment. */
export function downloadName(disposition: string | null, url: string): string {
  const star = disposition?.match(/filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/)?.[1];
  const plain = disposition?.match(/filename\s*=\s*"?([^";]+)"?/)?.[1];
  let name = '';
  try {
    name = star
      ? decodeURIComponent(star)
      : (plain ?? decodeURIComponent(new URL(url).pathname.split('/').pop() ?? ''));
  } catch {
    name = plain ?? '';
  }
  name = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 120);
  return name || 'download';
}
