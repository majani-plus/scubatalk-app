import { router } from 'expo-router';
import { isSite, openSitePage } from '@/lib/sitePage';
import { resourceRoute } from '@/features/resources/links';
import * as WebBrowser from 'expo-web-browser';
import { type LinkTarget, resolveLink } from 'scubatalk-sdk';

/** Open a link from post content: in-app routes for what the app shows, the browser for the rest. */
/** ScubaBoard pages open in the in-app web view with the app's login; anything else in the system browser. */
export function openUrl(url: string) {
  if (isSite(url)) return openSitePage(url);
  return /^https?:/.test(url) ? WebBrowser.openBrowserAsync(url) : undefined;
}

export function openLink(target: LinkTarget) {
  switch (target.type) {
    case 'thread':
      return router.push({
        pathname: '/thread/[id]',
        params: {
          id: target.id,
          ...(target.page && { page: target.page }),
          ...(target.postId && { post: target.postId }),
        },
      });
    case 'post':
      return router.push({ pathname: '/thread/[id]', params: { id: 0, post: target.id } });
    case 'forum':
      return router.push({ pathname: '/forum/[id]', params: { id: target.id } });
    case 'member':
      return router.push({ pathname: '/member/[id]', params: { id: target.id } });
    case 'conversation':
      return router.push({ pathname: '/conversation/[id]', params: { id: target.id } });
    case 'message':
      return router.push({ pathname: '/conversation/[id]', params: { id: 0, message: target.id } });
    case 'media':
      return router.push({ pathname: '/media/[id]', params: { id: target.id } });
    case 'resource':
      return router.push(resourceRoute(target));
    case 'external':
    case 'site':
    case 'unsupported':
      return openUrl(target.url);
    default:
      // attachment, album: no in-app screen yet.
      return undefined;
  }
}

/**
 * Open a search or activity result in the app. Uses the ids the parser found, else resolves the URL
 * (goto/post links, slugged thread URLs …); only links the app can't show go to the browser.
 */
export function openResult(r: { url: string; threadId?: number; postId?: number }) {
  if (r.postId) return router.push({ pathname: '/thread/[id]', params: { id: r.threadId ?? 0, post: r.postId } });
  if (r.threadId) return router.push({ pathname: '/thread/[id]', params: { id: r.threadId } });
  return openLink(resolveLink(r.url));
}
