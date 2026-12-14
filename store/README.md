# Store listings

- `play/`: Google Play listing (fastlane supply layout). Upload with:
  `fastlane run upload_to_play_store package_name:app.scubatalk json_key:./play_service_account.json metadata_path:./store/play skip_upload_aab:true skip_upload_changelogs:true track:internal version_code:<n>`
- `appstore/metadata/`, `appstore/screenshots/en-US/`, `appstore/age_rating.json`: App Store listing, screenshots and age rating, uploaded with the team App Store Connect API key (`fastlane/asc_api_key.json`, gitignored):
  `fastlane run upload_to_app_store api_key_path:fastlane/asc_api_key.json app_identifier:app.scubatalk app_version:1.0.0 metadata_path:store/appstore/metadata screenshots_path:store/appstore/screenshots app_rating_config_path:store/appstore/age_rating.json skip_binary_upload:true submit_for_review:false force:true run_precheck_before_submit:false overwrite_screenshots:true`
  The review phone number and demo account files are local only (gitignored).
- `appstore/store.config.json`: the same listing in EAS Metadata format (alternative).

Screenshots are built from `design/`:

- `design/raw/`: app screens from the iOS simulator in demo mode (`.maestro/04-store-shots.yaml`, status bar set to 9:41 with `xcrun simctl status_bar <device> override --time 9:41`). Demo mode runs a dev build on made-up members and posts from `src/features/demo`, offline; no real member or post appears in a screenshot. Release builds can't enter it.
- `design/frames.html`: the 8 frames (headline, real screen, zoom callouts); `design/render.sh` renders them with headless Chrome at 3x into `appstore/screenshots/en-US/` (1320×2868) and `play/en-US/images/phoneScreenshots/` (1080×1920).
- Fonts: Plus Jakarta Sans 800 and Inter, as on scubatalk.app (OFL, licences in `design/fonts/`).
