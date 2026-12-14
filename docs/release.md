# Releasing ScubaTalk

For maintainers. Builds and store uploads go through [EAS](https://docs.expo.dev/eas/) (project `@majani-plus/scubatalk`, profiles in `eas.json`). Store listing text and screenshots are uploaded with fastlane actions. You only need this to ship to the stores; to build and run the app yourself, see the [README](../README.md).

## Secrets

None of these are in git. Keep them outside the repo, or in EAS.

| Secret                                              | Where it's used                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `play_service_account.json` (repo root, gitignored) | Google Play service account: EAS Submit for Android (`eas.json`) and Play listing uploads      |
| `fastlane/asc_api_key.json` (gitignored)            | App Store Connect API key for App Store listing uploads                                        |
| `EXPO_ASC_*`, `EXPO_APPLE_TEAM_*` (shell env)       | The same App Store Connect key, so EAS can manage iOS credentials non-interactively            |
| APNs key, Firebase project                          | Push. The relay holds them as secrets; the app build only needs `GOOGLE_SERVICES_JSON` (below) |

EAS environment variables (production and preview environments):

- `PUSH_ENABLED=1` and `EXPO_PUBLIC_PUSH_RELAY_URL=https://push.scubatalk.app`
- `GOOGLE_SERVICES_JSON` (file secret)
- `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`
- `SENTRY_AUTH_TOKEN` (secret; uploads source maps and dSYMs during the build)

For local dev builds, put `EXPO_PUBLIC_SENTRY_DSN` in `.env.local` (gitignored).

## Test builds

With the App Store Connect key in your environment:

```bash
npx eas-cli build -p all --profile internal --auto-submit --non-interactive
```

- iOS goes to TestFlight.
- Android goes to the closed testing track (`alpha`).
- Build numbers come from EAS (`autoIncrement`, `appVersionSource: remote`) and are kept the same on iOS and Android: always build both platforms together (`-p all`). If they drift, line them up with `eas build:version:set -p ios|android -e internal` (interactive). The app shows `1.0.0 (build)` in Settings → About.

## Store listings

The listing text and screenshots live in `store/` (see `store/README.md`).

```bash
# Google Play: text, icon, feature graphic, screenshots
fastlane run upload_to_play_store package_name:app.scubatalk json_key:./play_service_account.json metadata_path:./store/play skip_upload_aab:true skip_upload_changelogs:true track:alpha version_code:<n>
# App Store: text, URLs, categories, review info, screenshots, age rating
fastlane run upload_to_app_store api_key_path:fastlane/asc_api_key.json app_identifier:app.scubatalk app_version:1.0.0 metadata_path:store/appstore/metadata screenshots_path:store/appstore/screenshots app_rating_config_path:store/appstore/age_rating.json skip_binary_upload:true submit_for_review:false force:true run_precheck_before_submit:false overwrite_screenshots:true
```

fastlane is pinned in the `Gemfile` (`bundle install`, then prefix the commands with `bundle exec`). The lanes in `fastlane/Fastfile` predate EAS and aren't used.

## Production release

1. Pick the TestFlight / closed-testing build that passed [`docs/store/write-checklist.md`](store/write-checklist.md).
2. iOS: `--auto-submit` has already uploaded it. In App Store Connect, attach the build to the version and submit it for review.
3. Android: promote the closed-testing release to production in Play Console.
4. Website: flip `launch.apkAvailable` / `launch.reposPublic` in `scubatalk-web/src/site.config.ts` when the APK release and public repos exist.

## APK on GitHub Releases

Every store release also ships as an APK (same version and build number, signed with the app's upload key, so it can't update a Play install):

1. `bunx eas-cli build -p android --profile apk`, download the `.apk`, and note `shasum -a 256`.
2. `gh release create vX.Y.Z --target <build commit> --notes-file <notes> --latest scubatalk-X.Y.Z.apk`, with the changelog section and the SHA-256 in the notes.
3. Redeploy the website: the download page reads the version, size, date and SHA-256 from the latest release at build time. Update `apkFallback` in `site.config.ts` too.
