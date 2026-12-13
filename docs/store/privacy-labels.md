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

## Privacy manifest

`app.config.ts` → `ios.privacyManifests`: no tracking; Crash and Other Diagnostic data; required-reason APIs UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1, DiskSpace E174.1. Before submission, grep `ios/Pods/**/PrivacyInfo.xcprivacy` for anything new.
