# ScubaTalk brand guidelines

The single source for names, wording and visual identity across the app, the SDK, the push relay, the website and the store listings. Every repo's `AGENTS.md` points here. If something isn't covered, follow what the app already does and add the rule here.

## Names

| Thing | Write it as | Never |
| --- | --- | --- |
| The app and the project | **ScubaTalk** (one word, capital S and T) | Scuba Talk, Scubatalk, SCUBATALK, Scuba-Talk, Scuba talk |
| The library | **ScubaTalk SDK** in prose; the package is `scubatalk-sdk` | Scuba Talk client, ScubaTalk Client SDK |
| The push relay | **ScubaTalk push relay** | Scuba Talk relay |
| The forum | **ScubaBoard** (one word, capital S and B, as the site spells it) | Scuba Board, Scubaboard, SB (in user-facing text) |
| The publisher | **Majani Plus** in prose; **Majani Plus LLC** in footers and copyright lines; **Majani Plus for Wholesale and Retail Trade LLC** on legal pages (terms, privacy) and where a store asks for the legal name | Majani+, MajaniPlus |

Lowercase `scubatalk` appears only in identifiers: the domain `scubatalk.app`, the bundle and package id `app.scubatalk`, repos `scubatalk-app`, `scubatalk-sdk`, `scubatalk-web`, `scubatalk-push-relay`, and code. Never in prose or headings.

## Who makes it

ScubaTalk is a **free, open-source community project, published by Majani Plus**. Use that line in footers, READMEs and about text. Majani Plus publishes the apps on the stores and runs the services (relay, crash reporting, website), so on legal pages it's named as the responsible party: "ScubaTalk is a free, open-source community project. Majani Plus for Wholesale and Retail Trade LLC publishes the app on the App Store and Google Play, runs the services it uses, and is responsible for them under this policy." Don't call it "community owned" (no legal owner exists besides Majani Plus) or "sponsored by Majani Plus" (blurs who is responsible).

## Always unofficial

ScubaTalk is independent. Wherever the app, the site, the SDK or a listing describes itself, it must not imply it is ScubaBoard's own app or endorsed by it. Standard line:

> ScubaTalk is an unofficial app for the ScubaBoard forums. It isn't affiliated with or endorsed by ScubaBoard. Posts and usernames belong to ScubaBoard and its members.

Don't use ScubaBoard's logo or colours as ours.

## Wording

- Tagline: **The ScubaBoard forums, made for your phone.**
- Voice: plain, friendly, specific. No hype ("revolutionary", "ultimate"), no exclamation marks in UI copy.
- Claims must stay true: free, open source (MIT, once the repos are public), no ads of our own, no analytics. Never say "no ads": the app shows ScubaBoard's. Speak well of them: "ScubaBoard's own ads, from the businesses that help keep the forum running. ScubaTalk earns nothing from them." Never ask people to tap an ad. Supporting ScubaBoard turns off most ads, not all, and only once the member switches them off: never promise an ad-free forum. Crash reports (Sentry) are on by default and can be turned off in Settings; say so where privacy is discussed.
- British or American spelling: follow the surrounding text; the app uses American spelling in UI strings.

## Visual

- Logo, symbol and app icons: the files in `design/brand/`, unchanged (no recolouring, redrawing or effects).
- Colours and type: `design/design-tokens/` (copied unchanged into `src/theme/tokens.ts`). Navy and harbour blue lead; red (`action`) only where the design brief allows.
- Fonts: the app uses the system font (SF Pro, Roboto). The website, SDK docs and store screenshots use Plus Jakarta Sans 800 for display and Inter for text.
- Store screenshots: real app screens, framed per `store/design/` (see `store/README.md`).
