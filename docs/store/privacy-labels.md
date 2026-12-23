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

The app shows ScubaBoard's own image ads, taken from the pages it loads. No ad network, no advertising identifier, and nothing about the ads is sent to us. When an ad has been on screen, the app tells ScubaBoard it was seen, as ScubaBoard's website does, for the ads ScubaBoard counts (`src/features/ads/useAdSeen.ts`). It reports taps the same way, with the ScubaBoard page the ad was on. ScubaTalk earns nothing from them.

- **Google Play:** App content › Ads › "Yes, my app contains ads". Check Data safety before release: view and tap counts go to ScubaBoard.
- **App Store:** age rating "Advertising": yes (`store/appstore/age_rating.json`). No third-party advertising SDK and no tracking. Check before release whether the view and tap counts sent to ScubaBoard need "Advertising Data" on the privacy label.
- ScubaBoard's "Go Red" ads sell its memberships and show like its other ads; for members they open the app's membership screen. The app's own "Support ScubaBoard" and "Remove ads" buttons (`src/features/support`) open ScubaBoard's membership page in the browser. Both stores restrict pointing to purchases made outside the app. Decided 23 December 2026: show them everywhere, explain openly in the review notes, and rethink if a store objects. `canAsk` in `useSupporter` turns the buttons off; the "Go Red" ads would need a filter in `src/features/ads/placement.ts` too.
- Review all of this before adding Google ads (AdMob).

## Privacy manifest

`app.config.ts` → `ios.privacyManifests`: no tracking; Crash and Other Diagnostic data; required-reason APIs UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1, DiskSpace E174.1. Before submission, grep `ios/Pods/**/PrivacyInfo.xcprivacy` for anything new.
