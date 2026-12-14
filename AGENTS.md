# AGENTS.md: ScubaTalk app

An unofficial, open-source (MIT) iOS and Android client for the ScubaBoard forums, by Majani Plus LLC. Expo SDK 58, React Native 0.88, TypeScript, Bun. Read these before writing code:

- `design/BUILD-BRIEF.md`: the design spec (22 screens in `design/screens/png`);
- `docs/internal/research/stack.md`: verified versions and platform facts;
- `docs/internal/PLAN.md`: the original architecture plan and decisions (historical; the code wins where they differ).

## Commands

```bash
bun install                 # never npm/yarn (hoisted linker in bunfig.toml)
bunx expo install <pkg>     # SDK-compatible version; keep `bunx expo-doctor` green
bun run ios | android       # dev build (expo run:*); one simulator or emulator at a time
bun run prebuild            # regenerate ios/ and android/ (CNG; never edit them by hand)
bun run check               # typecheck + lint + format check + jest: must pass before commit
```

## Expo has changed: don't trust training data

Before using any Expo or React Native API, check the SDK 58 docs (`https://docs.expo.dev/versions/v58.0.0/`, `https://docs.expo.dev/llms.txt`). Facts already verified are in `docs/internal/research/stack.md`:

- `expo/fetch` honours `redirect: 'manual'`;
- `Headers.getSetCookie` is missing, so the SDK runs in `cookieMode: 'platform'`;
- FormData parts must be strings, Blobs or `expo-file-system` `File`s, not `{uri,name,type}`;
- NativeTabs ignore background colour on iOS 26+.

## Architecture rules

- **Routes** live in `src/app/` (Expo Router) and stay thin. Features live in `src/features/<area>`, the kit in `src/ui`, the theme in `src/theme`, the data layer in `src/sdk`, services in `src/services`, and copy in `src/strings.ts`.
- **The SDK** is the npm package `scubatalk-sdk` (its `react-native` export resolves to its TypeScript source; source and docs at github.com/majani-plus/scubatalk-sdk). SDK changes are made and released there first, then picked up here with `bun update scubatalk-sdk`. Screens never call it directly: they use hooks and mutations in `src/sdk`.
- **No raw colours, sizes or fonts in features.** Use theme tokens (`design/design-tokens/tokens.ts` is copied unchanged to `src/theme/tokens.ts`) and kit components. Red (`action`) only where the brief allows.
- **Accessibility:** every icon-only control has a label; badges announce counts; unread status is part of row labels; text always scales; targets are 44pt or more.
- **Pace:** never fan out requests. Gate queries on screen focus; background polling uses `priority: 'low'`.
- **Privacy:** no analytics. Sentry is opt-out, and gets no URLs with ids, no content, no cookies and no user id.

## Testing on the live site

- Use your own ScubaBoard account to **read** and **preview** only. Don't post, comment, react, vote, follow or DM from the app while testing; write paths are tested against the SDK mock site (`scubatalk-sdk/testing`, demo mode). If you do test a write live, do it in a thread you own and say so in the PR.
- Credentials stay outside the repo (Maestro flows take them as `-e LOGIN=… -e PASSWORD=…`). Never commit or print them.
- Run one simulator or emulator at a time.

## Publishing

Add every user-visible change to `CHANGELOG.md` under **Unreleased**, in plain words; store "What's new" and TestFlight notes come from it.

Store uploads, releases and website deploys are done by the maintainers only (see `docs/release.md`). Agents don't submit to the stores, publish releases, make repos public or deploy without a maintainer's go-ahead.

## Issue tracking: beads

The maintainers track tasks with `bd` (beads); the database is in `.beads/`. Outside contributors can use GitHub issues instead. Run `bd prime` for the workflow.

```bash
bd ready                    # unblocked work
bd show <id>                # details
bd update <id> --claim      # start
bd close <id> --reason "…"  # finish
bd remember "insight"       # durable project knowledge
```

Close finished issues and run `bun run check` before committing.

## Rules learned the hard way

- **Sheets, not full-screen modals.** Anything that isn't sign-in or a media viewer opens as a sheet from `src/ui/BottomSheet.tsx`: `<BottomSheet>` for in-screen sheets, `<RouteSheet>` for a route (in the route file; the route is a `transparentModal` in `SHEET_ROUTES` in `src/app/_layout.tsx`). Sheets open short (`detent` `content` or `medium`), drag up to full height (`expandable`; full stops below the status bar) and down to close; wrap a header bar in `<SheetGrab>` so it drags too. `padded={false}` when the content has its own bars and padding. The sheet owns the keyboard and safe areas: no `KeyboardAvoidingView` inside it, no `insets` padding, no `flex: 1` root in a content-height sheet. Never use RN `Modal presentationStyle="pageSheet"` or stack `presentation: 'modal'` (full screen on Android). Not native `formSheet` either: it broke flex layouts and keyboard avoidance here, and react-native-screens 4.31 draws no grabber on Android.
- **ESLint 10** crashes `eslint-plugin-react` (`getFilename is not a function`); stay on ESLint 9 until eslint-config-expo moves.
- **React Compiler lint** flags ref access in functions built during render (toolbar arrays, step handlers). Wrap calls (`onPress={() => x.run()}`) or avoid the ref.
- **Session state**: the SDK updates `db.loggedIn` while parsing, after its `response` event. Re-check on query settle (`src/sdk/session.ts`), not on `response`.
- **Cookies** live on `scubaboard.com` (no `www`). Use `db.baseUrl` for cookie lookups.
- **Typed routes** regenerate when Metro runs; `tsc` errors on brand-new routes clear after the dev server sees them.
- **Maestro:** the flows in `.maestro/` run with Maestro 2.13 on the iOS simulator (2.3 timed out starting its iOS driver on Xcode 27). Dev builds drive themselves: drop `spike-run.txt` (a path like `/thread/123`, `kit`, or a spike plan number) into the app's Documents folder and launch; see `useDevRunHook` in `src/app/_layout.tsx`.
- Jest: `react-native-mmkv` is mocked in `test/mmkv-mock.ts` (Nitro has no native module in Jest).

## Brand (standing rule)

Names and wording follow `design/brand/BRAND.md`. In short: **ScubaTalk** (one word, never "Scuba Talk"), **ScubaTalk SDK** (package `scubatalk-sdk`), **ScubaBoard** (never "Scuba Board"), **Majani Plus** (legal pages: Majani Plus for Wholesale and Retail Trade LLC). Lowercase `scubatalk` only in identifiers. Always say the app is unofficial and not affiliated with ScubaBoard.
