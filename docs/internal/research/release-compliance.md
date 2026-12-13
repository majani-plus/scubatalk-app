# Release, compliance and infrastructure research

Researched 2026-11-29. Sources are linked inline. Versions were checked against the npm and rubygems registries, and only releases from 2026-11-15 or earlier were chosen.

## Top risks and decisions

1. **Apple guideline 5.2.2 (third-party services).** Apps must be "specifically permitted" to use a third-party service under its terms, and "authorization must be provided upon request". ScubaBoard's terms (operator: Intermedia Publications, Inc.) say nothing about apps, clients or APIs, so the app has no explicit permission. **Decision for the owner:** submit with honest review notes and a kill switch, or keep trying to reach Intermedia Publications first.
2. **Demo account.** Guideline 2.1 requires a demo login, but ScubaBoard's terms forbid multiple accounts for one person. Options: a second real person's account, a built-in demo mode, or the owner's own account.
3. **Content safety tools are mandatory** in both stores: report, block, keyword filter, terms acceptance before posting, and a published contact.
4. **Account deletion (5.1.1(v), Play).** Linking out to web sign-up still triggers the in-app account deletion requirement. **Default: no "Create account" link in store builds** (feature flag). Use "Sign out and erase local data", and explain how to close a ScubaBoard account.
5. **Branding.** No "ScubaBoard" in the app name or icon. Mention it only in the description, as fact, with the unofficial disclaimer.
6. **Google Play target API 36** has been required since 2026-08-31. Expo SDK 58 / React Native 0.88.1 target 36 by default.

## Pinned tool versions

| Tool                         | Version                                 | Released   |
| ---------------------------- | --------------------------------------- | ---------- |
| fastlane                     | 2.241.2                                 | 2026-10-26 |
| fastlane-plugin-sentry       | 2.8.1                                   | 2026-10-29 |
| @sentry/react-native         | 8.28.0 (Expo SDK 58 pin; 8.35.0 exists) | 2026-09-24 |
| @sentry/cli                  | 3.8.2                                   | 2026-10-22 |
| expo (SDK 58, GA 2026-10-15) | 58.0.25                                 | 2026-11-12 |
| react-native                 | 0.88.1                                  | 2026-10-27 |
| astro                        | 7.4.12                                  | 2026-11-13 |
| wrangler                     | 4.162.0                                 | 2026-11-13 |

## Apple (App Review Guidelines, updated 2026-10-16)

- **5.2.1 / 4.1(c) / 2.3.7:** no third-party trademarks in the name or icon, no copycat metadata, and the subtitle must not reference other apps. Description wording: "An unofficial, open-source client for the ScubaBoard forum. Not affiliated with or endorsed by ScubaBoard or Intermedia Publications, Inc."
- **4.2 minimum functionality:** the app must be more than a repackaged website (ScubaBoard has its own PWA). Show native value: native lists and navigation, Dynamic Type, dark mode, share sheet, photo upload, offline drafts, the composer, and Keychain login.
- **1.2 user-generated content (required):**
  - **Filter:** keyword filter, and hide content from ignored members.
  - **Report:** XenForo report, plus a "Report to ScubaTalk" email that hides the item locally straight away.
  - **Block:** XenForo ignore, plus a local block list.
  - **Contact:** hello@scubatalk.app, shown in the app and on the website.
  - **Terms:** accepted at first sign-in.
- **5.1.1(v) account deletion:** applies "if your app supports account creation". Linking to browser sign-up still counts. Credentials must stay on the device. Our design complies: the password goes only to scubaboard.com; the session cookies live in the device's native cookie store (HTTPCookieStorage / CookieManager); we run no server that receives credentials or content. The push relay only handles encrypted payloads, a device token and an endpoint.
- **Other unofficial clients** (Apollo used an official API; Mastodon/Lemmy use open protocols; HN has an official API; Tapatalk needed the forum owner's plugin): no public 5.2.2 rulings were found. Our position is weaker than all of these.
- **Suggested review notes:** free and MIT-licensed; unofficial and not affiliated; doesn't create accounts; credentials go only to scubaboard.com; session cookies stay in the device's cookie store; no server receives credentials or content (the optional push relay forwards encrypted notifications only). ScubaBoard's terms don't restrict clients. Outreach dates. We'll withdraw if the rights holder objects. Content safety tools. Demo account. Sentry can be turned off.
- **Mitigations:** identifying User-Agent with a contact URL; requests on user action, plus one small low-priority badge refresh a minute while the app is open; a remote kill switch (static JSON on scubatalk.app); record outreach attempts.
- **Other requirements:**
  - age rating questionnaire (user-generated content, messaging);
  - EU distribution needs DSA trader details (address, phone, email);
  - submissions need Xcode 26 or later with the iOS 26 SDK (since 2026-04-28).

## Google Play

- **Impersonation and IP policy:** don't imply affiliation, and don't use ScubaBoard's logo or name in the title or icon.
- **User-generated content:** terms accepted before posting, plus in-app report and block, including for direct messages.
- **Account deletion:** triggered if the app "directs the user to an app account creation flow outside of the app". No sign-up link means it likely doesn't apply. Still publish scubatalk.app/delete, for Sentry data and local data.
- **Data safety:**
  - Sentry: crash logs and diagnostics, collected, not shared, optional, encrypted in transit.
  - Conservative choice (recommended): also declare user IDs, messages, photos and other user content as collected for app functionality, since they go only to ScubaBoard.
- **Target API 36** is required now.
- **12 testers for 14 days** applies to personal accounts created after 2023-11-13. Organization accounts seem exempt; check the Console.
- **First upload:** the first AAB is uploaded by hand in the Console; `supply` automates after that.

## Privacy

- **Apple privacy labels:** only data that we or our SDKs can access counts as collected. Declare Crash Data and Other Diagnostic Data (Sentry); Performance Data only if tracing is on. Not linked, not tracking, used for app functionality.
  - Strip `user.id` in `beforeSend`.
  - Turn on "Prevent Storing of IP Addresses" in the Sentry project.
- **Privacy manifest:** `expo.ios.privacyManifests`. Aggregate the required-reason APIs by hand: UserDefaults `CA92.1`, FileTimestamp `C617.1`, SystemBootTime `35F9.1`, DiskSpace `E174.1`. Set `NSPrivacyTracking: false`, and declare collected data types (crash, performance, other diagnostic). Grep `node_modules/**/PrivacyInfo.xcprivacy` for anything extra.
- **Privacy policy must cover:**
  - who we are: Majani Plus LLC and contact;
  - credentials and content go only to ScubaBoard;
  - cookies are stored on the device and erased on sign-out;
  - Sentry: what is sent, the sub-processor, retention, opt-out and deletion;
  - the push relay, which stores only a token and endpoint;
  - no analytics, ads or sale of data;
  - children, GDPR/CCPA rights and effective date;
  - the unofficial disclaimer.

## fastlane without EAS

Superseded: releases are built and submitted with EAS (see `docs/release.md`).

Gemfile pins fastlane 2.241.2.

- `ios/` and `android/` are gitignored, generated by `expo prebuild --clean` in each lane.
- Build numbers come from `BUILD_NUMBER` in `app.config.ts`. Use the higher of the TestFlight and Play counts plus one, so both stores stay aligned.
- **iOS:** `app_store_connect_api_key`, `match` (private git repo, read-only in builds), `update_code_signing_settings`, `build_app`, `upload_to_testflight`.
- **Android:** `gradle(task: "bundle", build_type: "Release", properties: injected signing)`, `upload_to_play_store(track: "internal", release_status: "draft")`.
- Secrets live in `.env` files and a keystore outside the repo.
- **Sentry uploads:** the `@sentry/react-native/expo` plugin covers iOS JS and dSYMs. Android R8 mappings need `experimental_android.enableAndroidGradlePlugin`. `fastlane-plugin-sentry` is the fallback.

## Sentry (@sentry/react-native 8.28.0, the Expo pin)

- **Setup:** Expo plugin, plus `getSentryExpoConfig` in Metro config.
- **Init timing:** no native init (`useNativeInit` off). Initialize only after reading the opt-out setting.
- **Turning it off:** call `Sentry.close()`. Re-enabling may need a restart to catch native crashes.
- **Data minimisation:**
  - `sendDefaultPii: false` and `tracesSampleRate: 0`; no replay or feedback;
  - console breadcrumbs off;
  - redact URLs in breadcrumbs and events;
  - in `beforeSend`, delete `user`, the request's cookies and headers.
- **Sentry project settings:** turn on server-side scrubbing and "Prevent Storing of IP Addresses".

## Website

- **Hosting:** Cloudflare now recommends Workers static assets for new static sites. Astro static output with `wrangler.jsonc` (`assets.directory: ./dist`, `not_found_handling: 404-page`); `_headers` works.
- **Pages needed for stores:** `/privacy`, `/support` (Apple requires a support URL), `/terms` (EULA plus content rules), `/delete`.
- **App links:** optional. They work for scubatalk.app links only, never scubaboard.com.

## Accessibility and UX

- **iOS HIG:**
  - Liquid Glass belongs in the navigation and control layer only, with Reduce Transparency and Increase Contrast respected.
  - Tab bars float, use one-word labels and SF Symbols, and have no "More" tab.
  - Show one sheet at a time.
  - Expo SDK 58 `NativeTabs` and native toolbars are stable.
- **Android:** edge-to-edge is on by default; handle insets and predictive back.
- **WCAG 2.2 AA:**
  - contrast 4.5:1 for text, 3:1 for controls;
  - text resizable to 200%;
  - 44pt / 48dp targets;
  - a button alternative for every swipe action;
  - paste and password managers allowed at login;
  - focus never hidden behind floating bars;
  - every control has a label and role.
