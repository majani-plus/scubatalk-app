# Contributing to ScubaTalk

Thanks for helping. ScubaTalk is a community project, not affiliated with ScubaBoard. Also read [AGENTS.md](AGENTS.md): its architecture rules, gotchas and live-testing rules apply to everyone, not only coding agents.

## Setup

```bash
git clone https://github.com/majani-plus/scubatalk-app
cd scubatalk-app
bun install
bun run ios        # or: bun run android
```

You need Bun 1.4+, Node 22.13+, and Xcode 27 or the Android SDK 36. See the [README](README.md) for configuration; nothing is required to build and run the app.

## Before you open a pull request

- `bun run check` passes (typecheck, lint, format check, unit tests). `bun run format` fixes formatting.
- Add packages with `bunx expo install <pkg>` so the version matches the Expo SDK, and keep `bunx expo-doctor` green. Use Bun, not npm or yarn.
- Don't edit `ios/` or `android/`: they're generated. Native changes go in `app.config.ts`, `plugins/` or `modules/`.
- UI changes: include screenshots in light and dark mode, check the largest text size, and give every icon-only control an accessibility label.
- Use theme tokens and the kit in `src/ui`, not raw colours, sizes or fonts.
- Copy goes in `src/strings.ts`. Names and wording follow [design/brand/BRAND.md](design/brand/BRAND.md) (ScubaTalk, one word; always unofficial).

## Testing against the live site

- Use your own ScubaBoard account, and only to read. Don't post, react, vote, follow or send messages from a development build; write paths are tested against the SDK's mock site (`scubatalk-sdk/testing`).
- If a change must be tried live, do it in a thread you own and say so in the PR.
- Never commit credentials, cookies, HAR files or screenshots that show private messages.

## Where changes belong

- Data from ScubaBoard is wrong or missing: that's usually the [ScubaTalk SDK](https://github.com/majani-plus/scubatalk-sdk) (`scubatalk-sdk` on npm). Fix it there first; once the fix is released, update the dependency here (`bun update scubatalk-sdk`). To try an unreleased SDK change, `bun link` your local checkout.
- Push delivery: the [push relay](https://github.com/majani-plus/scubatalk-push-relay).

## Being a good citizen

The app must stay gentle on ScubaBoard: requests happen on user action, queries are gated on screen focus, background polling is low priority, and the SDK spaces requests apart. Don't add prefetching across many pages, bulk downloads, or anything that works around rate limits, captchas or bans.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
