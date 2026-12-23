# ScubaTalk

The ScubaBoard forums, made for your phone. ScubaTalk is a free, open-source (MIT) iOS and Android app by Majani Plus. No analytics, no tracking. The ads in the app are ScubaBoard's own, from the businesses that help keep the forum running. ScubaTalk earns nothing from them. Members can also support ScubaBoard directly from the app.

> ScubaTalk is an unofficial app for the ScubaBoard forums. It isn't affiliated with or endorsed by ScubaBoard. Posts and usernames belong to ScubaBoard and its members.

Website: [scubatalk.app](https://scubatalk.app)

<p>
  <img src="store/appstore/screenshots/en-US/01-6.9.png" width="200" alt="Feed screen" />
  <img src="store/appstore/screenshots/en-US/02-6.9.png" width="200" alt="Forums screen" />
  <img src="store/appstore/screenshots/en-US/03-6.9.png" width="200" alt="Thread screen" />
</p>

## Status

Version 1.3.0 is out on Android: [Google Play](https://play.google.com/store/apps/details?id=app.scubatalk), or the signed APK from [GitHub releases](https://github.com/majani-plus/scubatalk-app/releases/latest) (also linked from [scubatalk.app/download](https://scubatalk.app/download)). The iPhone version is waiting for App Store review. What changed in each build is in [CHANGELOG.md](CHANGELOG.md).

## How it fits together

| Repo                                                                          | What                                                                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `scubatalk-app` (this repo)                                                   | The Expo / React Native app                                                                       |
| [`scubatalk-sdk`](https://github.com/majani-plus/scubatalk-sdk)               | The ScubaTalk SDK: talks to ScubaBoard and parses its pages. Installed from npm (`scubatalk-sdk`) |
| [`scubatalk-push-relay`](https://github.com/majani-plus/scubatalk-push-relay) | Optional Cloudflare Worker that forwards ScubaBoard's encrypted Web Push to APNs and FCM          |
| [`scubatalk-web`](https://github.com/majani-plus/scubatalk-web)               | The website, scubatalk.app (privacy, terms, support, the remote status file)                      |

The app talks to scubaboard.com directly. Passwords and posts never go to any ScubaTalk server.

## Requirements

- [Bun](https://bun.sh) 1.4 or newer (the package manager; don't use npm or yarn)
- Node.js 22.13 or newer (for the Expo CLI)
- iOS: macOS with Xcode 27 and a simulator or device
- Android: Android SDK 36 and an emulator or device

## Setup

```bash
git clone https://github.com/majani-plus/scubatalk-app
cd scubatalk-app
bun install
bun run ios        # or: bun run android (builds and installs a dev build)
```

`bun run ios` and `bun run android` generate the native `ios/` and `android/` folders (Continuous Native Generation; they're gitignored, so never edit them by hand). After the first build, `bun run start` starts Metro for the installed dev build. `bun run prebuild` regenerates the native folders from scratch.

## Checks

```bash
bun run check      # typecheck, lint, format check and unit tests (all offline)
bun run format     # apply Biome formatting
```

Run `bun run check` before opening a pull request.

## Configuration

Everything is optional. Without any of it, the app builds and runs normally with crash reporting and push turned off. Copy `.env.example` to `.env.local` (gitignored) for local values; release builds take them from EAS environment variables.

| Variable                       | Purpose                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| `EXPO_PUBLIC_SENTRY_DSN`       | Sentry DSN for crash reports. Empty means no crash reporting                                  |
| `SENTRY_ORG`, `SENTRY_PROJECT` | Sentry org and project for source map and dSYM uploads                                        |
| `SENTRY_AUTH_TOKEN`            | Secret. Turns on the Sentry build plugin that uploads source maps and dSYMs                   |
| `PUSH_ENABLED`                 | Set to `1` to build the push notification extension (iOS) and FCM service (Android)           |
| `EXPO_PUBLIC_PUSH_RELAY_URL`   | URL of your push relay. The notifications setting only appears when it's set                  |
| `GOOGLE_SERVICES_JSON`         | Path to (or EAS file secret for) the Firebase `google-services.json`, needed for Android push |

Push also needs your own relay deployment with your own APNs key and Firebase project; see the [push relay README](https://github.com/majani-plus/scubatalk-push-relay). Releases are built with EAS: see [docs/release.md](docs/release.md).

## Project layout

- `src/app/`: routes (Expo Router), kept thin
- `src/features/`: screens and components by area
- `src/ui/`, `src/theme/`: the UI kit and theme tokens
- `src/sdk/`: hooks and mutations over the SDK
- `modules/`, `plugins/`: local native modules (cookies, Web Push decryption) and config plugins
- `design/`: brand, design tokens, the build brief and mockups
- `store/`: store listings and screenshots
- `docs/`: release process and store notes; `docs/internal/` holds historical planning notes

## Contributing

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md). [AGENTS.md](AGENTS.md) has the architecture rules and gotchas, for people and coding agents alike. Names and wording follow [design/brand/BRAND.md](design/brand/BRAND.md).

## Security

Please report vulnerabilities privately: see [SECURITY.md](SECURITY.md), or email hello@scubatalk.app.

## License

[MIT](LICENSE) © Majani Plus LLC. Posts and usernames shown in the app belong to ScubaBoard and its members.
