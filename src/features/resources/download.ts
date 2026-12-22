import { File, Paths } from 'expo-file-system';
import { openSitePage } from '@/lib/sitePage';
import { USER_AGENT } from '@/sdk/client';

/**
 * A file hosted on ScubaBoard: fetched with the app's session cookies over the app's own network stack
 * (IPv4 first, src/lib/network.ts), saved to the cache, then handed to the system share sheet to open or
 * save. A page instead of a file (a version with several files, a login wall) opens in the web view.
 */
export async function openSiteFile(url: string) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  const type = res.headers.get('content-type') ?? '';
  // The site's own page explains a login wall or a missing permission better than an error can.
  if (type.includes('text/html')) return openSitePage(url);
  if (!res.ok) throw new Error(`ScubaBoard answered ${res.status}`);
  const file = new File(Paths.cache, downloadName(res.headers.get('content-disposition'), res.url || url));
  if (file.exists) file.delete();
  file.create();
  file.write(new Uint8Array(await res.arrayBuffer()));
  // Loaded on use: dev clients built before 1.2.0 don't have the native module.
  const Sharing = await import('expo-sharing');
  await Sharing.shareAsync(file.uri, { mimeType: type.split(';')[0] || undefined });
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
