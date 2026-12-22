# React Native stack research

Researched 2026-11-29. Every version was checked with `npm view <pkg> time` or on GitHub, and was released on or before 2026-11-15. Expo SDK packages use the pins in `expo@58.0.25`'s `bundledNativeModules.json`.

**Version policy (updated 2026-11-30):** use the versions `bunx expo install` picks for the SDK and keep `bunx expo-doctor` green. The original 14-day minimum release age was dropped at the owner's request. `bunfig.toml`:

```toml
[install]
linker = "hoisted"
```

## Versions

| Package                                                          | Version          | Released     | Notes                                                                       |
| ---------------------------------------------------------------- | ---------------- | ------------ | --------------------------------------------------------------------------- |
| expo                                                             | 58.0.25          | 2026-11-12   | SDK 58 (GA 2026-10-15), built for iOS 27; Liquid Glass from iOS 26          |
| expo-template-default                                            | 58.0.34          | 2026-11-12   | `create-expo-app --template default@58.0.34`                                |
| react-native                                                     | 0.88.1           | 2026-10-27   | New Architecture only                                                       |
| react                                                            | 19.3.0           | 2026-09-09   | SDK pin                                                                     |
| typescript                                                       | ~6.0.3           | 2026-04-16   | template                                                                    |
| expo-router                                                      | 58.0.31          | 2026-11-11   | `expo-router/native-tabs` is stable; form sheets                            |
| react-native-screens                                             | 4.30.1           | 2026-10-28   |                                                                             |
| react-native-safe-area-context                                   | 5.11.1           | 2026-11-03   |                                                                             |
| @expo/ui                                                         | 58.0.28          | 2026-11-11   | SwiftUI/Compose: MenuView (context menus), Switch, Picker, SegmentedControl |
| expo-glass-effect                                                | 58.0.5           | 2026-10-23   |                                                                             |
| expo-symbols                                                     | 58.0.5           | 2026-11-11   | SF Symbols, plus Android md icons in tabs                                   |
| expo-build-properties                                            | 58.0.12          | 2026-10-31   |                                                                             |
| expo-dev-client                                                  | 58.0.20          | 2026-11-12   |                                                                             |
| @shopify/flash-list                                              | 2.3.2            | 2026-06-10   | Expo pin. Fallback: Legend List 3.7.2                                       |
| @tanstack/react-query (+ persist-client, sync-storage-persister) | 5.107.1          | 2026-11-06   |                                                                             |
| react-native-mmkv                                                | 4.3.2            | 2026-06-22   | needs react-native-nitro-modules 0.37.2                                     |
| expo-secure-store                                                | 58.0.3           | 2026-11-11   |                                                                             |
| expo-image                                                       | 58.0.18          | 2026-10-28   |                                                                             |
| react-native-reanimated / worklets                               | 4.7.1 / 0.13.0   | 2026-10 / 09 | Expo pair                                                                   |
| react-native-gesture-handler                                     | 3.3.0            | 2026-09-11   | new hook API                                                                |
| expo-haptics                                                     | 58.0.8           | 2026-11-11   |                                                                             |
| react-native-keyboard-controller                                 | 1.22.7           | 2026-10-12   | composer                                                                    |
| expo-image-picker                                                | 58.0.10          | 2026-10-01   |                                                                             |
| expo-file-system                                                 | 58.0.13          | 2026-10-28   | its `File` is the upload body (see networking)                              |
| expo-web-browser                                                 | 58.0.8           | 2026-11-11   | external links                                                              |
| react-native-webview                                             | 14.0.1           | 2026-06-20   | sign-up and captcha sheets (shared cookies)                                 |
| @sentry/react-native                                             | 8.28.0           | 2026-09-24   | Expo pin; exact                                                             |
| jest-expo / jest                                                 | 58.0.14 / 30.5.2 |              | unit tests                                                                  |
| @testing-library/react-native + test-renderer                    | 14.1.0 + 1.3.1   |              |                                                                             |
| Maestro CLI                                                      | 2.12.1           | 2026-11-02   | end-to-end                                                                  |
| eslint-config-expo                                               | 58.0.4           |              | `expo lint` (React Compiler and hooks rules)                                |
| @biomejs/biome                                                   | 2.6.7            | 2026-11-11   | formatting                                                                  |

## Key findings

- **Expo SDK 58:** iOS 16.4+, Android 7+ (minSdk 24), targetSdk 36, compileSdk 37. Build with Xcode 27.x. Strict TypeScript API (no deep imports). Prebuild generates a UIScene lifecycle. R8 is on by default for Android release builds (ProGuard rules may be needed).
- **Bun:** officially supported. Node LTS is still needed for `create` and `prebuild`. Put `@sentry/cli` in `trustedDependencies`. Use the hoisted linker.
- **SDK as a submodule:**
  - The SDK's `exports` point at a gitignored `dist/`. **Add a `"react-native": "./src/index.ts"` condition** in the SDK; Expo's tsconfig sets `customConditions: ["react-native"]`.
  - Make the submodule a Bun workspace, so `node-html-parser` resolves.
  - Metro resolves `.ts`-extension imports.
  - The app's tsconfig needs `allowImportingTsExtensions`.
- **Native tabs (stable in SDK 58):**
  - badges, `tintColor`, `minimizeBehavior="onScrollDown"`, a search role tab;
  - all tabs mount eagerly, and they can't be nested;
  - on iOS 26+, `backgroundColor` is ignored: the system draws Liquid Glass, so a navy _tint_ only;
  - on Android, Material bottom navigation with a navy background works.
- **Form sheets:**
  - `sheetAllowedDetents`, `sheetGrabberVisible` (iOS), `sheetCornerRadius`, `sheetInitialDetentIndex`;
  - Android sheets have no native header or nested stacks.
  - Unverified: corner radius 32 on Liquid Glass sheets.
- **@expo/ui MenuView:** on Android it wraps its trigger in a Pressable (the child's `onPress` won't fire), and `ref.show()` works on Android only.
- **Styling:** Unistyles 3.8.1 was the research recommendation. **Decision: plain `StyleSheet` plus a `useTheme()` hook**: fewer native dependencies, and no Babel-to-Metro plugin migration. Theme changes are rare re-renders.
- **Lists:** FlashList v2, with explicit image aspect ratios.

## Networking facts that affect the SDK on React Native

- SDK 58's global `fetch` is `expo/fetch`:
  - `redirect: 'manual'` is honoured natively (a real 3xx with a readable Location);
  - `credentials` defaults to `include`;
  - `Headers` has no `getSetCookie`, so the SDK picks `cookieMode: 'platform'` (correct).
  - RN's old whatwg fetch ignores `redirect`. Don't set `EXPO_PUBLIC_USE_RN_FETCH`.
- **IPv4 first (Dec 2026, 1.1.1 and 1.2.0):** ScubaBoard's AAAA (`2a02:247a:233:1800:1::1`) stopped answering on 80/443; its A (`85.215.43.64`) works. On some networks (AT&T mobile data) the IPv6 handshake completes and then stalls, so even Happy Eyeballs never falls back. One switch, `PREFER_IPV4_DEFAULT` in `src/lib/network.ts` (plus a per-device override in Settings › Advanced), drives `modules/network` (`ScubaTalkNetwork`), read on every connection:
  - **Android, app requests:** `expo/fetch`, expo-image and RN networking build their OkHttp client through RN's `OkHttpClientProvider`. RN 0.88 ships OkHttp 4.9.2: no Happy Eyeballs, addresses tried one by one, no connect timeout. The module sets the provider's factory: an IPv4-first `Dns`, 7 s connect timeout per address, RN's cookie jar container and one shared 10 MB HTTP cache.
  - **Local CONNECT proxy** on 127.0.0.1 (ephemeral port): tunnels only `scubaboard.com:443` and `*.scubaboard.com:443` (403 for anything else, so it's no open relay for other apps), connects IPv4 first with 7 s per address, then pipes bytes (no TLS interception).
  - **Android web view:** androidx.webkit `ProxyController` override with reverse bypass, so only scubaboard.com hosts use the proxy (skipped if the WebView lacks `PROXY_OVERRIDE_REVERSE_BYPASS`).
  - **iOS 17+:** `ProxyConfiguration(httpCONNECTProxy:)`, `matchDomains = ["scubaboard.com"]` (a suffix match, so subdomains too), `allowFailover = true`, on expo/fetch (`ExpoFetchCustomExtension`), RN networking (`RCTSetCustomNSURLSessionConfigurationProvider`), `WKWebsiteDataStore.default()` (the web view sheet) and SDWebImage's default downloader config (expo-image). The configurations copy the defaults (shared cookie storage, accept-always). The proxy connects to the IPv4 literal first, which the OS synthesises to NAT64 on IPv6-only networks (App Review), then IPv6; with the switch off it connects by host name (system order). iOS 16: untouched.
  - Not covered: Custom Tabs / SFSafariViewController. Site pages and media open in the web view; hosted resource files download through `fetch` into the cache and open in the share sheet.
  - Settings › Advanced › Connection test (`/connection-test`) times TCP and TLS for each address separately; "Copy result" gives users something to send us.
  - **Turning it off:** set `PREFER_IPV4_DEFAULT = false` (connections then use the system's order everywhere; devices that switched it on themselves keep it). Once ScubaBoard's IPv6 is fixed for good, delete `modules/network` and the native calls in `src/lib/network.ts`.
- **Cookies:**
  - iOS uses `HTTPCookieStorage.shared`, shared with WKWebView when `sharedCookiesEnabled`.
  - Android: fetch and WebView share `android.webkit.CookieManager`.
  - So the sign-up WebView and the SDK share one session (verify end to end).
- **Uploads:** `expo/fetch` FormData rejects `{uri, name, type}`. Parts must be strings, Blobs, or objects with `bytes()`. Pass an `expo-file-system` `File` (it implements Blob, with `name` and `bytes()`). `new Blob([ArrayBuffer])` throws in RN.
- **URL:** Expo installs a spec-compliant `URL` and `URLSearchParams`; no polyfill needed. `AbortController`, `TextDecoder` and `structuredClone` are available.

## Testing, lint, i18n

- **Testing:** jest-expo plus RNTL for components; Maestro for end-to-end flows on release builds.
- **Lint:** `expo lint` (ESLint 10 + eslint-config-expo), with Biome for formatting.
- **i18n decision:** keep all copy in one `src/strings.ts` from day one (swappable for i18next later); ship English only.

## Platform requirements

- **Google Play:**
  - targetSdk 36 is required (since 2026-08-31);
  - edge-to-edge is mandatory on Android 16;
  - predictive back is on by default;
  - orientation locks are ignored at 600dp and wider.
- **App Store:** builds need Xcode 26+ with the iOS 26 SDK.

## Verify on a device

1. Sheet corner radius on iOS Liquid Glass sheets.
2. FlashList inside NativeTabs: minimize-on-scroll, scroll-to-top.
3. The WebView sign-up session handoff, on both platforms.
4. Image upload using an expo-file-system `File`.
5. HTML parsing speed (`node-html-parser`) on Android: a 500 KB forum list and a 170 KB thread.
