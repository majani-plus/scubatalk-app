import { requireNativeModule } from 'expo';

/**
 * Native cookie store access for one site. In `cookieMode: 'platform'` the SDK's session lives in the
 * platform cookie store (HTTPCookieStorage / WKWebsiteDataStore on iOS, CookieManager on Android),
 * which JavaScript can't clear. Values are never exposed to JS — only names, for diagnostics.
 */
type SiteCookiesModule = {
  /** Delete every cookie for these hosts (and their www. twin) from the native store and the WebView store. */
  clear(hosts: string[]): Promise<void>;
  /** Names of cookies currently stored for a URL. */
  names(url: string): Promise<string[]>;
};

export default requireNativeModule<SiteCookiesModule>('SiteCookies');
