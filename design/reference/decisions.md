# ScubaTalk — decisions

## Name and legal (29 Nov 2026)
- App name: **ScubaTalk**. Domain: scubatalk.app.
- "ScubaBoard" is never used in the app name or subtitle. It appears only in the store description: "An unofficial, open-source client for ScubaBoard. Not affiliated with ScubaBoard."
- Published and hosted under Majani Plus LLC. MIT licence line: "Copyright (c) 2026 Majani Plus LLC".
- Risk posture: if the owner objects, comply. Fetch content live for each reader; don't cache or mirror it beyond on-device caching. Send credentials only to ScubaBoard. No ads of our own, no tracking. ScubaBoard's ads are shown as its owner asked (December 2026); no revenue comes to ScubaTalk.

## Logo (29 Nov 2026)
- Direction B: diver-down flag as a speech bubble.
- On a 160-unit grid: body 104 × 84 with 26-unit corners; narrow tail that flows out of the body and ends in a rounded tip; 25-unit stripe corner to corner at 39°; mark sits 3 units above centre in the icon tile.
- Bubble path: `M54 30 H106 A26 26 0 0 1 132 56 V88 A26 26 0 0 1 106 114 H60 C51 114 43 121 35 131.5 Q31 136.5 29.5 131 C28.6 120 28 109 28 96 V56 A26 26 0 0 1 54 30 Z`
- Stripe: `<rect x="-30" y="60" width="220" height="25" transform="rotate(39 80 72)"/>` clipped to the bubble.
- Logo colours: Flag red #E8332A, Deep navy #072344, Board navy #12426F, white. Icon tile gradient #12426F → #072344.
- Wordmark: Plus Jakarta Sans ExtraBold, −4% tracking, Deep navy.

## App colour: "Deep Water A1 · Brick red" (29 Nov 2026)
- Chosen because red used sparingly guides the eye instead of everything washing out monochrome.
- Rejected: blue-grey with white cards (overdone), nautical sand with teal, original Deep Water (red too strong).
- Exact values live in `design-tokens/tokens.ts` (light ink-3 is #59677D, dark badge #C2453C, both adjusted to pass AA).

## Design system
- An earlier v2 design system draft is outdated; `design-tokens/` plus `BUILD-BRIEF.md` supersede it until it's rebuilt from the A1 mockups.
