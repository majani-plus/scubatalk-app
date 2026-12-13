# React Native spike results

Run 2026-11-29 with a dev build (Debug, Hermes) of `src/app/spike.tsx` on the iOS 26.5 simulator (iPhone 17 Pro, Xcode 27.2), against the live site, read-only. The upload check posted to a local echo server, never to ScubaBoard. Automated runs: credentials go into the app sandbox as a file that the app deletes after reading, and `index.tsx` opens `/spike?run=N` when `spike-run.txt` exists (dev only).

## iOS: all pass

| Check                                                             | Result                                                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Guest forum list (`/forums/`, 506 KB)                             | 12 categories; parse 244 ms (Debug, simulator)                                                                  |
| Thread page (201 KB)                                              | 10 posts; parse 104 ms (Debug, simulator)                                                                       |
| `expo/fetch` with `redirect: 'manual'`                            | real 301 with a readable `Location`                                                                             |
| Multipart upload body with an `expo-file-system` `File`           | echo saw `upload=file:spike-photo.jpg:2048:image/jpeg` plus string fields                                       |
| Login (`cookieMode: 'platform'`)                                  | `loggedIn=true`, user parsed                                                                                    |
| WebView (`sharedCookiesEnabled`, same UA)                         | `data-logged-in="true"` on `/account/`: sign-up/captcha sheets share the session                                |
| Restart                                                           | session restored; only the persistent `xf_user` cookie survives (session cookies drop at exit), which is enough |
| Native clear (`modules/site-cookies`)                             | after clear, a fresh client is a guest (`loggedIn=false`)                                                       |
| Custom User-Agent `ScubaTalk/1.0.0 (ios; +https://scubatalk.app)` | no Cloudflare challenge on any request                                                                          |

**Findings**

- The site's cookies live on `scubaboard.com` (no `www`). Use `db.baseUrl` for every cookie lookup.
- The SDK's `asFile` re-wrapped expo `File`s in RN's polyfill; fixed in the SDK (1c9b576) to pass them through.
- Parse cost is fine in Debug; re-measure on an Android release build.

## Not yet done

- **Android:** the debug build compiles (`BUILD SUCCESSFUL`), but the emulator could not boot while the machine was under heavy load from other projects. Rerun `run=1`, `run=2` on Android (`adb reverse tcp:8081 tcp:8081`; credentials via `run-as app.scubatalk`).
- Release build (R8 + Hermes) smoke test and release parse timing.
- Navigation items (NativeTabs + root-stack thread + formSheet composer with keyboard on Android, open at first unread + prepend) move into the shell tasks (st-mjm.1/2) where the real screens are built.
