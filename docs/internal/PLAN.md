# ScubaTalk app: plan

Status: v1 plan, 2026-11-29. Historical: kept for the reasoning behind decisions; the code and `AGENTS.md` win where they differ. Progress is tracked in beads (`bd ready`, `bd list`). Inputs:

- the design handoff (`design/`: brief, tokens, 22 screens, brand assets);
- `research/stack.md` and `research/release-compliance.md` (in this folder);
- the SDK, `vendor/scubatalk-sdk` (git submodule).

## 1. Product

ScubaTalk is a free, open-source (MIT), **unofficial** iOS and Android client for the ScubaBoard forums, published by Majani Plus LLC. It is a native, phone-first way to read and take part. The SDK already covers everything the site offers members; the app is the frontend.

**Principles** (from the design brief):

- native first;
- content first;
- red used sparingly;
- calm and accessible (17pt body text, Dynamic Type, 44pt targets, WCAG AA);
- plainly labelled unofficial;
- ScubaBoard's own ads only (since 1.3.0), no tracking, no analytics. Sentry crash reporting only, and users can turn it off.

## 2. Stack (details and versions in `research/stack.md`)

| Concern             | Choice                                                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework           | Expo SDK 58.0.25, React Native 0.88.1, React 19.3, TypeScript 6, New Architecture                                                                               |
| Package manager     | Bun (hoisted linker), versions from `expo install` (expo-doctor green); Node LTS for Expo CLI                                                                   |
| Native projects     | Continuous Native Generation (`expo prebuild`), `ios/` and `android/` gitignored                                                                                |
| Navigation          | Expo Router 58: `NativeTabs` (Liquid Glass on iOS 26+, navy tint; Material on Android), native stacks, `formSheet` sheets                                       |
| Styling and UI kit  | `StyleSheet` + `useTheme()` + `makeStyles()` over the handoff tokens; our own primitives in `src/ui`                                                            |
| Native controls     | `@expo/ui` (menus, switch, picker, segmented control), `expo-symbols`                                                                                           |
| Lists               | FlashList v2                                                                                                                                                    |
| Server state        | TanStack Query v5, persisted to MMKV (offline reading)                                                                                                          |
| Local storage       | react-native-mmkv (settings, reading positions, drafts, cache); expo-secure-store (secrets)                                                                     |
| Session             | the SDK in `cookieMode: 'platform'`: the native cookie store (HTTPCookieStorage / CookieManager), shared with the sign-up WebView; cleared natively on sign-out |
| Images and media    | expo-image, expo-image-picker, expo-file-system `File` for uploads                                                                                              |
| Gestures and motion | Gesture Handler 3, Reanimated 4, expo-haptics, keyboard-controller                                                                                              |
| WebView             | react-native-webview (sign-up, password reset, captcha)                                                                                                         |
| Errors              | @sentry/react-native 8.28 (opt-out, no PII, no tracing, no replay)                                                                                              |
| Push                | v1: Web Push → Cloudflare Worker relay → APNs/FCM; decrypted on the device                                                                                      |
| Testing             | jest-expo + RNTL (units and components), Maestro (end to end, read-only on the live site)                                                                       |
| Lint and format     | `expo lint` (ESLint + eslint-config-expo), Biome formatting                                                                                                     |
| Builds              | Planned as local fastlane lanes; superseded by EAS Build and Submit (see `docs/release.md`)                                                                     |
| Copy                | `src/strings.ts` (English only, ready for i18n)                                                                                                                 |

## 3. Architecture

```
app/                          Expo Router routes (thin: read params, compose features)
  _layout.tsx                 providers: Theme, QueryClient, Session, Sentry; root Stack
  (tabs)/_layout.tsx          NativeTabs: forums · new · search · alerts · me
  (tabs)/forums/…             forums home → forum (stack inside the tab)
  (tabs)/new, search, alerts, me
  thread/[id].tsx             root stack, so the tab bar is hidden; floating reply bar
  compose.tsx                 formSheet: reply / new thread / DM / comment
  sheets/…                    reactions, who-reacted, session-expired, web (sign-up / reset / captcha), filters
  login.tsx, two-factor.tsx, onboarding.tsx
  member/[id].tsx, media/…, resources/…, messages/…, settings/…
src/
  theme/                      tokens.ts (from the handoff, unchanged), ThemeProvider, useTheme, makeStyles
  ui/                         the kit: Text, Button, IconButton, Chip, Pill, Badge, UnreadDot, Avatar, Icon,
                              ListGroup, Row, Card, Divider, Skeleton, Banner, EmptyState, SegmentedTabs,
                              TextField, CodeInput, Switch, Sheet chrome, FloatingButton, HeaderBar, Toast
  content/                    PostContent: renders the SDK content tree (parseContent) with kit components
  sdk/                        client singleton, query keys, hooks per area, mutations, error → UI mapping
  features/<area>/            screen bodies and area components (forums, thread, composer, alerts, messages,
                              search, media, resources, profile, settings, auth, onboarding)
  services/                   storage (MMKV), secure, sentry, haptics, push, linking, kill switch
  strings.ts
vendor/scubatalk-sdk/      the SDK (git submodule + Bun workspace; "react-native" export → src)
fastlane/                     lanes (not run against the stores without approval)
design/                       the handoff (tokens, brand, screens)
docs/                         PLAN, research, decisions, store (review notes, privacy labels, metadata)
```

**Rules:**

- Screens never call the SDK directly. Data goes through `src/sdk` hooks; writes through mutations, which handle `ScubaTalkError` and show the site's own wording.
- No raw colours or sizes in features: only theme tokens and kit components.
- Every icon-only control has an accessibility label; badges announce counts; unread status is part of row labels.
- **Pace:** the SDK spaces requests at least 300 ms apart. Queries don't fan out, there's no prefetch storm, and background polling uses `priority: 'low'`.
- **Privacy:** Sentry gets no URLs with ids, no content, no cookies, and no user id.

## 4. Milestones and epics (beads)

Epics follow the design brief's order, plus infrastructure:

0. **Foundations:**
   - scaffold (SDK 58 template, Bun, exact pins, tsconfig, lint and format, jest);
   - SDK submodule + workspace + `react-native` export condition;
   - **React Native spike** on a simulator and emulator: fetch redirects, platform cookies across restarts, WebView cookie sharing, `File` uploads (preview only), parse timing; fix the SDK where needed;
   - theme layer; app icons and splash; `AGENTS.md`.
1. **Navigation shell:** NativeTabs with badges, tab stacks, root stack for threads, sheets, deep-link parsing (`resolveLink` targets).
2. **UI kit:** primitives and a kit gallery screen (dev only) to check light and dark, and Dynamic Type at the largest sizes.
3. **Reading path (core):**
   - forums home (watched carousel, categories, collapse);
   - forum (filters sheet, pinned sheet, rows, pagination);
   - thread (post cards, content renderer, quotes, polls, Q&A view, "new since last visit" divider, jump pill, reading positions);
   - media viewer;
   - external and in-app links.
4. **Writing path:**
   - composer sheet (reply, quote, new thread with prefix/tags/watch, DM, media comment; Markdown toolbar; @mentions; photo upload; preview; synced drafts; flood countdown; verify outcomes);
   - reactions (picker, who-reacted);
   - Q&A votes and solution;
   - bookmarks; watch.

   Tested live with preview and drafts only, never posting.
5. **Account:**
   - onboarding; login; two-factor; sign-up and reset web sheets (behind `features.signUpLink`);
   - session-expired sheet; sign out and erase local data.
6. **Everything else:**
   - New feed; Alerts (grouped, mark read); Messages and Conversation (bubbles for 1:1, post cards for groups);
   - Search (scopes, filters, highlights); Profile (dive profile, followers); Media grid; Resources and detail;
   - Settings: profile and dive details, signature, privacy, alert and push toggles per type, two-step management, appearance, text size, images on cellular, crash reporting, about and unofficial notice, licenses;
   - offline, empty and maintenance states.
7. **Content safety (store blocker):**
   - report (site report + "Report to ScubaTalk" email, with the item hidden locally);
   - block (site ignore + local block list, including DMs);
   - keyword filter;
   - terms acceptance before first post;
   - contact info.
8. **Push:**
   - relay Worker (separate repo `scubatalk-push-relay`, deployed by the maintainers; optional for anyone building the app);
   - the app's Web Push keys (P-256 + auth secret in secure storage);
   - subscribe after login; unsubscribe on logout or toggle;
   - iOS Notification Service Extension (Swift, config plugin) to decrypt aes128gcm;
   - Android FCM data messages decrypted in a Kotlin service (config plugin);
   - polling fallback.

   Needs an APNs key and a Firebase project.
9. **Accessibility and quality:**
   - VoiceOver and TalkBack pass; largest text sizes; Reduce Motion and Reduce Transparency;
   - Maestro flows (read-only) on both platforms;
   - performance (FlashList, parse timing);
   - error states for every `ScubaTalkError` code.
10. **Release infrastructure (prepared, not run):**
    - fastlane lanes (`ios beta`, `android internal`, `android apk` for GitHub Releases);
    - Sentry config and upload hooks;
    - privacy manifest;
    - kill switch (`https://scubatalk.app/status.json`);
    - store metadata and review notes drafts;
    - signing setup docs.
11. **Website** (`scubatalk-web`, separate repo): built from the website handoff, hosted on Cloudflare.

## 4b. Changes after the plan review (Fable, 2026-11-29)

1. **Push stays in v1 (the owner's call) but is sequenced last, behind a flag, after polling works.** It can't be verified autonomously: there are no APNs or Firebase credentials, and testing is read-only. Implementation notes:
   - iOS needs an alert push with `mutable-content: 1` and placeholder text, because a Notification Service Extension doesn't run for data-only pushes;
   - the private key goes in a shared Keychain access group or App Group;
   - payloads must fit the 4 KB limit, with a "fetch on wake" fallback;
   - the relay needs a delete path and should verify ScubaBoard's VAPID signature.
2. **The session lives in the native cookie store** (`HTTPCookieStorage` / `CookieManager`), not the Keychain. Review notes and privacy text are corrected accordingly.
3. **Sign-out must clear native and WebView cookies even when offline:** native cookie clearing plus a spike check.
4. **The spike is widened:**
   - NativeTabs + root-stack thread + `formSheet` composer with keyboard on Android (fallback: full-screen modal);
   - open at first unread and prepend the previous page without a jump;
   - a release build (R8 + Hermes) smoke test;
   - the Cloudflare challenge: `cf_clearance` is tied to the User-Agent, so the WebView and fetch UAs must match, or the "Verify in browser" sheet won't unblock fetch;
   - whether a custom UA draws challenges;
   - parse timing on a release build.
5. **Order:** login, two-step and session-expired come right after the navigation shell. Onboarding polish comes later.
6. **Content safety is designed into the reading path:** blocked users and keyword filtering are applied in list rows and `PostContent` from the start.
7. **Routes:**
   - forum, member, media and resource screens are _shared routes_ inside every tab's stack (`(tabs)/(feed,forums,search,alerts,me)/forum/[id]`);
   - threads live on the root stack (no tab bar);
   - the root anchor is set, so deep links and notification taps get a back stack.
8. **Writes:**
   - nothing is written live by the agent; no live uploads either, since a preview upload leaves an orphan attachment;
   - writes are proven against the SDK mock site;
   - **demo mode:** the app can run on the mock site (`scubatalk-sdk/testing` as `fetch`), for Maestro write flows, deterministic screenshots, and possibly the store demo;
   - the owner runs a written write-checklist before submission (`docs/store/write-checklist.md`).
9. **Terms are accepted at sign-in** (satisfies both stores).

**Also adopted:**

- queries gated on tab and screen focus (all tabs mount eagerly);
- a capped image box before images load;
- the thread screen may use FlatList for its 10-post pages (FlashList for forum and feed lists), decided in the spike;
- the persisted cache gets a version buster, a max age, a size cap, a wipe on sign-out, and excludes DMs and alerts;
- expo-network for the offline banner;
- expo-image-manipulator to resize photos and convert HEIC before upload;
- an indeterminate upload state;
- error boundaries at the root, per route and per post;
- `parse-issue` events go to Sentry without content;
- performance budgets (§8);
- composer drafts saved to MMKV first, swipe-to-dismiss blocked while a draft exists, one sheet at a time;
- `supportsTablet: false`;
- the kill switch fails open.

**Flagged for the owner:** the stock Material bottom bar on Android (and the system bar on iOS below 26) instead of the drawn navy capsule (native first; the capsule can come later).

## 5. Decisions taken

- **Direct messages:** chat bubbles for 1:1, post-style cards for groups.
- **Push:** real push in v1, through a Cloudflare Worker relay (cost $0–5 a month at realistic scale).
- **Bundle ID:** `app.scubatalk` on both platforms.
- **Styling:** plain `StyleSheet` + tokens, not Unistyles (fewer native dependencies).
- **No "Create account" link in store builds by default** (account-deletion rules). The web sheet exists behind `features.signUpLink`, on in dev builds.
- **Requests:** an identifying User-Agent (`ScubaTalk/<version> (+https://scubatalk.app)`), requests only on user action plus gentle polling, and a remote kill switch.
- **No OTA updates in v1.**

## 6. Open questions at planning time (also in beads, label `question`)

1. 5.2.2 strategy: submit with honest notes, or contact Intermedia Publications (ScubaBoard's operator) first?
2. The App Review demo account: whose account?
3. Apple Developer, Play Console and Firebase credentials for push and builds (APNs key, `google-services.json`, match repo, Play service account).
4. Is the Play account an organization account (exempt from the 12-tester rule)?
5. Website: privacy effective date, log retention, and the push and Sentry wording.
6. Enable the sign-up link in store builds anyway?

## 7. Performance budgets (release builds)

- Cold start to the first forums frame: under 2.5 s on a mid-range Android, under 1.5 s on a recent iPhone.
- Thread open (cached session): first post visible in under 1.2 s after the network reply.
- Parsing: a 170 KB thread in under 150 ms, and the 500 KB forum list in under 400 ms, on Android release.
- Scrolling: no dropped-frame bursts in forum and thread lists on Android release.

## 8. Testing rules

- Use your own account for reading and preview only: never post, comment, react, vote or DM from the app during testing.
- One emulator or simulator running at a time.
- Mock-site tests (`scubatalk-sdk/testing`) cover every write path.
