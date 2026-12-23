# ScubaTalk: design handoff

ScubaTalk is an unofficial, open-source (MIT) mobile client for the ScubaBoard forums, published by Majani Plus LLC. This folder contains the approved brand, colour, and mockups, so you can build the app.

## Start here

1. **`BUILD-BRIEF.md`**: how the app should look and behave, screen by screen. Read it in full before writing UI code.
2. **`screens/contact-sheet.png`**: all 22 screens at a glance. Then open each screen in `screens/png/` as you build it.
3. **`design-tokens/tokens.ts`**: drop it into the app (for example `src/theme/tokens.ts`) and use only these values. `theme('light' | 'dark')` returns the resolved palette.
4. **`reference/client-sdk-design-brief.md`**: what the `scubatalk-sdk` SDK provides. The screens are built on it.

## Contents

```
BUILD-BRIEF.md              Implementation spec (principles, colour roles, navigation, 22 screens, behaviour, a11y)
design-tokens/
  tokens.ts                 React Native tokens: palette (light/dark), type, space, radius, size, elevation
  tokens.json               Same values, platform-neutral
brand/
  logo/                     Symbol (SVG + 1024 PNG), one-colour symbols, wordmark lockups
  app-icon/                 iOS default/dark/tinted 1024, Android adaptive + monochrome layers, Play Store 512
  web/                      Favicon and Apple touch icon for scubatalk.app
screens/
  png/                      01–22 mockups, 390×844pt @2x
  contact-sheet.png         Overview of every screen
  source/                   Editable canvas sources (*.dc.html); read inline styles for exact spacing and copy
reference/
  decisions.md              Name, legal stance, logo construction, colour decision
  client-sdk-design-brief.md
  colour-*.png              The chosen palette and the options explored
```

## Suggested order of work

1. **Theme layer.** Install the tokens and add a `useTheme()` hook that follows the system appearance and offers a Settings override. Set up the app icons (`app.json`: `ios.icon` with dark and tinted variants, `android.adaptiveIcon` with foreground, background and monochrome).
2. **Navigation shell.** Five tabs (Forums · New · Search · Alerts · Me) with the floating navy tab bar and native stacks. Sheets come next.
3. **Primitives.** List groups, rows, chips, buttons (action, tonal, plain), avatar, badge, unread dot, post card, quote block, skeletons, banners.
4. **Reading path.** Forums home, then forum, then thread. Include jump-to-first-unread and the "new since your last visit" divider. This is the core of the app; get it right first.
5. **Writing path.** Composer sheet: drafts, flood control, mentions, photo upload. Reactions and Q&A votes.
6. **Account.** Onboarding, login, 2FA, the sign-up web sheet, the session-expired sheet.
7. **Everything else.** New feed, Alerts, Messages and Conversation, Search, Media, Resources, Profile, Settings, and the offline and empty states.
8. **Accessibility pass.** Test at the largest Dynamic Type and font scale, with VoiceOver and TalkBack, Reduce Motion and Reduce Transparency, in both themes.

## Ground rules

- **Use native components first.** Theme platform navigation, sheets and menus; don't rebuild them.
- **Use red sparingly.** Brick red (`action`) only on primary actions, unread markers, the new-posts divider, your votes and badges.
- **Names and wording:** follow `brand/BRAND.md` (ScubaTalk, one word; always unofficial).
- **Keep the logo exact.** Never recolour or redraw it; use the files in `brand/`.
- **Respect ScubaBoard.** Send credentials only to ScubaBoard. Show ScubaBoard's own ads (they help keep the forum running; ScubaTalk earns nothing from them) and add none. No tracking, no analytics on content. Label the app as unofficial in onboarding and About.
- **Treat mockup content as placeholder.** Usernames, threads and resource names in the mockups aren't real data.
- **Flag open questions to the maintainer** rather than guessing. They're listed at the end of the screen notes in `BUILD-BRIEF.md`, including chat bubbles versus post-style DMs.
