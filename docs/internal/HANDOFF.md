# Handoff: state of ScubaTalk (2026-11-29)

A status snapshot written for the owner during the initial build (historical). Testing on the live site was read-only: no posts, comments, reactions, votes or DMs were sent from the app.

## Status 2026-11-30 (latest)

- **Releases:** EAS builds; iOS auto-submits to TestFlight (app 6840903232), Android to closed testing (live). Store listings for both stores uploaded with fastlane (see `docs/release.md`). Play review submitted by the owner; App Store declarations done by the owner.
- **Push:** relay deployed at https://push.scubatalk.app (repo `scubatalk-push-relay`) with APNs and FCM secrets; builds from 5 (iOS) / 7 (Android) have push on.
- **Testing:** Maestro 2.13 flows in `.maestro/` pass on the iOS simulator (login + full read-only tour) with a test account (credentials passed as env vars, never stored in the repo).
- **Sentry:** projects `majani-plus/scubatalk-app` and `majani-plus/scubatalk-push-relay` (IP addresses not stored). The app's DSN, org, project and source-map token are EAS environment variables, so store builds from 11 report crashes (crash reports only, scrubbed; off if the member turns them off) with readable stack traces. The relay reports errors only and uploads source maps on `bun run deploy && bun run postdeploy`.
- **Simulator tip:** if apps stop launching on the simulator, `killall -9 com.apple.CoreSimulator.CoreSimulatorService` (shuts down all simulators).

## Repos

| Repo                           | What                                                    | State                                                                                                                  |
| ------------------------------ | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `majani-plus/scubatalk-client` | the SDK                                                 | lint, typecheck, 83 tests and package checks pass. New since last time: `members.about`, RN `File` uploads, lint fixes |
| `majani-plus/scubatalk-app`    | the app (this repo)                                     | `bun run check` passes; runs on the iOS simulator against the live site                                                |
| `majani-plus/scubatalk-web`    | scubatalk.app (Astro, Cloudflare Workers static assets) | builds; ready for you to connect Cloudflare                                                                            |

Task tracking: `bd ready` / `bd list` in this repo (beads, prefix `st-`).

## What works

**Rendered** on the iOS simulator with live data (each screen opened directly; nothing was tapped, because no UI driver ran):

- Native tab bar (Liquid Glass, navy tint), one stack per tab, threads full screen.
- Forums home (categories, unread, watched carousel), forum (sort and filters, pinned, unread dots, pages), thread (native renderer for quotes, spoilers, code, lists, tables, images, embeds; opens at first unread; "new since your last visit"; jump pill; polls; question votes).
- Login, two-step (UI), onboarding, Me, member profile with dive card, Settings (appearance, text size, filters, account links, sign-out), New feed, Search (incl. members), Alerts, Messages, conversation, Media gallery and viewer, Resources.
- Web sheet for sign-up / reset / Cloudflare checks: shares the app's session (the site shows you logged in inside it).
- Composer (Markdown + toolbar, local preview, drafts on device, flood countdown, uncertain-send states), reactions picker, report, block, hide, keyword filter.
- Offline banner, session-expired sheet, light and dark themes.

**Also confirmed:** each tab's stack starts on its own root (read from the live navigation state; an earlier bug opened every tab on Forums home), and a real first launch shows onboarding.

**Interacted with** (beyond first render): only through code paths, not taps: login via the SDK on the device (spike), restart persistence, native cookie clearing, WebView session sharing, multipart upload to a local echo server. Never tapped: the Log in button itself, the jump pill, sheets, sign-out, onboarding on a real first launch, opening a thread at the first unread post. See beads `st-n2l.6`.

## Built but NOT verified

- **Android: never run on a device or emulator.** `./gradlew assembleDebug` succeeds with every native module (push, notifications, cookies) and the Hermes bundle builds, but the emulator would not boot: the Mac was at load 90–280 with RAM exhausted by other projects. First thing to do: `bun run android`, then the spike (`spike.md`).
- **Every write path** (reply, new thread, DM, react, vote, report, upload, mark read, block→site ignore): tested only by type-checking and against the SDK's verified calls. Run `docs/store/write-checklist.md` with your account.
- Composer photo upload, Download on resources (the in-app browser may not share cookies for hosted files): compile, not run.
- **Push** is built end to end but never run: relay (now its own repo, `majani-plus/scubatalk-push-relay`, tests pass), native keys and RFC 8291 decryption (`modules/web-push`, test vector passes), the iOS Notification Service Extension and Android FCM service (`plugins/with-push.js`, only when `PUSH_ENABLED=1`), and the app flow (Settings row appears when `EXPO_PUBLIC_PUSH_RELAY_URL` is set). To turn it on:
  1. Apple: register App Group `group.app.scubatalk` and App ID `app.scubatalk.PushExtension` (with the App Group); add the extension's profile to match; create an APNs key.
  2. Firebase project for `app.scubatalk`; `GOOGLE_SERVICES_JSON=<path>`.
  3. Deploy the relay with its secrets (`scubatalk-push-relay` README); its `APNS_ENV` must match the build.
  4. Build with `PUSH_ENABLED=1 EXPO_PUBLIC_PUSH_RELAY_URL=https://push.scubatalk.app`.
  5. Add a monochrome Android notification icon (the service uses the app icon for now).
- Release build (R8 + Hermes), performance budgets, VoiceOver/TalkBack pass, Maestro flows (Maestro 2.3 can't drive Xcode 27).

## Decisions I made (change if you disagree)

- **Composer is a page sheet**, not a form sheet: form sheets broke layout and the keyboard.
- **Session lives in the native cookie store**, not the Keychain. Sign-out clears it natively, offline too.
- **Terms are accepted at sign-in** with a line under Log in (Apple 1.2), linking to scubatalk.app/terms.
- **Sign-out erases blocks and filters too** (Settings says so). Display settings are kept.
- **ESLint 9**, not 10 (eslint-plugin-react crashes on 10).
- Stock native tab bar on Android and iOS < 26, not the drawn navy capsule.

## Owner follow-ups at the time

1. **Website legal pages** were rewritten (2026-11-30) to match the app. Company details, Egyptian governing law and the effective date are filled in (2026-12). Sentry's "Prevent storing of IP addresses" is on for both projects. Have a lawyer review before launch.
2. **24-hour report review** (terms §6): act on emailed reports by adding post or member ids to `hiddenPosts` / `hiddenMembers` in `scubatalk-web/public/status.json` and redeploying.
3. Open questions in `PLAN.md` §6: 5.2.2 strategy, demo account, credentials (APNs, Firebase, match, Play), Play organisation account, sign-up link in store builds.
4. Cloudflare: connect `scubatalk-web` for auto-deploy; deploy `scubatalk-push-relay` when you want push.

## SDK gaps found while building (worth adding)

- Search can't filter by type (threads vs posts) or search members; results lack totals and reply counts.
- Conversations: no last-message snippet, starred flag, participants, reactions or read receipts; can't open at latest.
- Alerts: no type field (the app infers it from the wording).
- Thread summaries: no unread count or snippet ("8 new").
