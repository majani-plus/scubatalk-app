# Privacy declarations (draft)

## Apple privacy "nutrition" label

- **Data used to track you:** none.
- **Data linked to you:** none.
- **Data not linked to you:** Crash Data, Other Diagnostic Data (Sentry; only when crash reports are on). Purpose: App Functionality.
- Login, posts and messages go only to ScubaBoard; the developer can't access them, so they are not "collected" under Apple's definition.

## Google Play data safety

- **Collected:** Crash logs, Diagnostics (optional, encrypted in transit, not shared).
- **Conservative choice (recommended):** also declare User IDs, Messages, Photos and Other user content as collected for App functionality, not shared, because the app transmits them to ScubaBoard on the member's behalf.
- **Deletion:** https://scubatalk.app/delete explains local erase and how to close a ScubaBoard account.

## Ads

The app shows ScubaBoard's own image ads, taken from the pages it loads. No ad network, no advertising identifier, and nothing about the ads is sent to us or reported to ScubaBoard. ScubaTalk earns nothing from them.

- **Google Play:** App content › Ads › "Yes, my app contains ads". Data safety is unchanged.
- **App Store:** age rating "Advertising": yes (`store/appstore/age_rating.json`). The privacy label is unchanged: no third-party advertising SDK and no tracking.
- Ads that sell ScubaBoard memberships are left out (`src/features/ads/placement.ts`): both stores restrict pointing to purchases made outside the app.
- Review all of this before adding view and click counting, or Google ads (AdMob).

## Privacy manifest

`app.config.ts` → `ios.privacyManifests`: no tracking; Crash and Other Diagnostic data; required-reason APIs UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1, DiskSpace E174.1. Before submission, grep `ios/Pods/**/PrivacyInfo.xcprivacy` for anything new.
