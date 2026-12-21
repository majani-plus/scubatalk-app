# ScubaTalk: design build brief

This is the design spec for building the ScubaTalk mobile app (iOS and Android, React Native / Expo). It sits alongside `reference/client-sdk-design-brief.md`, which describes what the `scubatalk-sdk` SDK can do. This document says how it should look and behave.

- **Screens:** `screens/png/` holds 22 screens at iPhone size (390 × 844 pt, rendered @2x). They are the visual target.
- **Tokens:** `design-tokens/tokens.ts`, mirrored in `tokens.json`, is the source of truth for colour, type, spacing, radius and elevation. Don't copy hex values out of the screen files; the tokens are more precise in a couple of places.
- **Brand:** `brand/` has the logo, app icons for every platform variant, and web icons.

---

## 1. Principles

1. **A modern revamp of ScubaBoard, not a copy.** It should be familiar through the forum structure, ScubaBoard's own vocabulary and unread conventions, and the red-and-navy identity. The 2005 look is gone.
2. **Native first.** Use the platform's own navigation, tab bar, sheets, menus, share sheet, search and haptics. Theme them; don't rebuild them. Apollo (the Reddit client) is the reference for "feels like it belongs on the phone".
3. **Content first.** Bars are compact and get out of the way while reading; posts are the product. No interstitials, and nothing moves under the reader.
4. **Red guides the eye.** Brick red (`action`) appears only on primary buttons, unread counts and dots, the "new since your last visit" divider, your own votes, and alert badges. Everything else is navy and harbour blue on cool off-white. If red starts showing up decoratively, it has stopped working.
5. **Calm and accessible for older, experienced divers.**
   - Body text is 17pt and scales with Dynamic Type / font scale.
   - Tap targets are at least 44pt.
   - Every text pair passes WCAG AA (checked).
   - Colour is never the only cue: unread is a dot plus bold weight plus a count.
6. **Unofficial, plainly stated.** Onboarding and Settings/About say: "Unofficial app. ScubaTalk isn't affiliated with ScubaBoard. Posts and usernames belong to ScubaBoard and its members."

---

## 2. Colour: "Deep Water A1 · Brick red"

Use the semantic roles in `tokens.ts` (`palette.light` / `palette.dark`):

| Role | Light | Dark | Used for |
|---|---|---|---|
| `bg` | #E9EEF4 | #0B1A2E | Screen background |
| `surface` | #F8FAFC | #11243F | Cards, list groups, posts, sheets |
| `fill` / `fillStrong` | #E5EBF2 / #DDE4EE | #18304F / #1E3A5E | Chips, quote blocks, inputs, segmented track |
| `ink` / `ink2` / `ink3` | #17263D / #506078 / #59677D | #E1E8F1 / #A3B2C6 / #93A3B8 | Text: primary, secondary, tertiary (times, counts) |
| `navy` | #17375C | #12294A | Tab bar, onboarding and login hero, profile banner |
| `harbour` / `link` | #24507F | #1E4470 / link #9DC0EA | Links, usernames, breadcrumbs, feature card, switches on, own chat bubbles |
| `container` / `onContainer` | #DCE4EF / #17375C | #1E3A5E / #D3DEEC | Tonal buttons (Browse as guest, Watching), selected filters, unread forum tiles |
| `action` / `onAction` | #B4473E / #FFF | #EE8A7F / #33100C | Primary buttons, unread count pills, "New thread" and "Upload" buttons, jump-to-unread |
| `actionText` | #A9433A | #F29A90 | Red text: unread reply counts, unread times, divider label, your vote score |
| `actionTint` | #F6E1DE | #3A2433 | Search-match highlight, your upvote button |
| `badge` | #C2453C | #C2453C | Alert and message count badges |
| `brand.logoRed` | #E8332A | same | **Logo only** |

The dark theme is a deep navy, not black, designed for night reading on liveaboards. Follow the system appearance by default, with a manual override in Settings.

---

## 3. Type, space, shape

- **Fonts:** the system font only: SF Pro on iOS, Roboto on Android. The mockups use Inter as a stand-in. Plus Jakarta Sans ExtraBold is for the wordmark only; it's already rendered in `brand/logo/`, so don't ship the font.
- **Scale:** `type` in tokens.
  - `largeTitle` 34/800 for tab roots
  - `title2` 25/800 for thread titles
  - `title3` 20/700 for section headers
  - `body` 17/26 for post text
  - `footnote` 13 for metadata
- **Text rules:**
  - Allow font scaling everywhere.
  - Use tabular numerals for counts.
  - Thread titles wrap and never truncate.
  - Forum last-post lines clamp to one line, with an ellipsis.
- **Spacing:** a 4pt grid. Screen margins are 16pt; space between cards is 12–16pt.
- **Radius:**
  - chips and buttons: fully round (capsules)
  - icon tiles: 14
  - inputs and quote blocks: 16
  - grouped lists: 22
  - cards: 24
  - post cards: 26
  - sheets: 32 (top corners)
- **Elevation:** light mode uses soft rings and lift (`elevation.light`); dark mode uses 1pt hairline rings. Only floating elements get real shadow: the tab bar, the reply bar and the floating buttons.

---

## 4. Navigation

- **Tabs:** Forums · New · Search · Alerts · Me.
  - The bar is a floating navy capsule, 16pt from the screen edges, sitting above the home indicator.
  - The selected tab is a light pill with a filled icon. Inactive tabs are outline icons in `tabInactive`.
  - The Alerts tab carries a red count badge.
  - On iOS 26, prefer the native tab bar (Liquid Glass) tinted navy if the Expo version in use supports native tabs. Otherwise, build the capsule exactly as drawn. Either way, it minimises or hides on scroll down and returns on scroll up.
- **Messages** live in Alerts: a navy "Messages" card at the top of Alerts, plus an envelope button with a badge on the Forums header.
- **Sub-pages** (forum, thread, profile and so on) use a transparent header with circular back and action buttons; titles live in the content.
- **Threads** hide the tab bar and show the floating reply bar instead.
- **Sheets** (composer, reactions, session expired, sign-up web view) use native sheets with a grabber, top radius 32 and a navy scrim.

---

## 5. Screen by screen

The file names refer to `screens/png/`. Content in the mockups (usernames, threads, resources) is placeholder.

1. **`01-onboarding`**
   - A navy hero with the app icon, "ScubaTalk" and "The ScubaBoard forums, made for your phone."
   - A white sheet with three benefit rows, the unofficial notice, "Log in" (action), "Browse as guest" (tonal) and "New to ScubaBoard? Create an account" (link).
   - Guests can read everything; ask them to log in only when an action needs it ("Log in to reply").
2. **`02-forums-home`**
   - Header: the logo symbol, "Forums", a Messages button with a badge, and "Mark all read".
   - **"Pick up where you left off":** a horizontal carousel of unread watched threads. The first card is solid harbour, the rest are surface cards, and the next card peeks past the edge.
   - **Categories:** a coloured category tile plus the name and forum count, then a grouped list of forums.
   - Each forum row:
     - an icon tile (unread: `container` tile with a filled icon; read: `fill` tile with an outline icon)
     - the name (700 when unread, 500 when read)
     - the last post on one line: "title · user · time"
     - an unread count pill in `action`, and a chevron
   - Categories collapse.
3. **`03-forum`**
   - Breadcrumb (the category), forum title and description.
   - Filter chips: sort ("Latest activity", dark chip), Unread, Questions, prefixes. All the filter and sort options are listed in the SDK brief, and they open in a sheet.
   - "2 pinned threads" is a single amber row that opens a sheet.
   - Thread rows: avatar, unread dot, prefix chip (colours in `prefixChips`), lock icon on locked threads, the title (wrapping; bold when unread), "author · last reply user", and a reply count (red when unread) with the age.
   - A floating "New thread" button (`action`) sits above the tab bar.
   - Pages load 20 threads at a time.
4. **`04-thread`**
   - Header: breadcrumb, prefix, title, "starter · age · replies · views", and a "Watching" toggle (tonal).
   - **Post cards:**
     - avatar with an online dot
     - username in harbour, plus an "OP" badge for the starter
     - user title and dive range
     - post number
     - the body at 17/26
     - reactions summary ("kelpie and Pisa") with React and Reply icon buttons
   - Quotes are `fill` blocks with "name said"; tapping one jumps to the original.
   - The **"8 new since your last visit"** divider is a red hairline with a red label.
   - **Floating reply bar:** a "Write a reply" field plus a jump pill ("2 / 15 ↓"), which jumps to the first unread post, then to the latest.
   - Open threads at the first unread post. Note that ScubaBoard repeats the first post at the top of every page; show it only once.
5. **`05-reactions`**
   - Long-press React to open a floating row of the 8 reactions, in site order with their colours (`reactions`).
   - Your current reaction gets a ring; tapping it again removes it.
   - Tapping the summary opens the "who reacted" sheet, with filter chips per type.
6. **`06-question-thread`**
   - A vote column: up (tonal red when it's your vote), the score (red when you've voted), and down.
   - The solution post has a green ring and a "Solution" chip.
   - The sort control reads "Top votes".
   - Tables render as bordered grids.
7. **`07-composer`**
   - A sheet with Cancel, the title, "Draft saved · syncs to ScubaBoard", and Send.
   - **Flood control:** the Send button becomes a countdown ("28s") with an amber explanation.
   - @mention autocomplete appears as a floating list. Inserted mentions are harbour chips.
   - Photo thumbnails show an upload progress state.
   - The toolbar above the keyboard has Bold, Italic, Link, Quote, List, Mention, Photo and Preview.
8. **`08-new-feed`**
   - Segmented tabs: Unread · Watched · All new · Media.
   - Cards show the forum (with its colour tile), a red "8 new" pill, the title, and "who did what" with a snippet.
9. **`09-alerts`**
   - "Mark all read", then the Messages card, then alerts grouped by day.
   - Each alert shows the actor's avatar with a small type badge (quote, mention, reaction, reply, follow), the sentence with the target in bold, and the time.
   - Unread rows have a `unreadRow` background (the brightest on the page) and a red dot; read rows' text is muted (`ink2`).
10. **`10-profile`**
   - Navy banner, a large avatar and "Edit profile".
   - Name, user title, location and join date, then three stat tiles.
   - A **Dive profile** card with diver type, dive range, years certified, agencies, level, rebreather and equipment.
   - "Find content" (action) and "Bookmarks" (tonal).
11. **`11-thread-dark`:** the dark theme reference.
12. **`12-login`:** a navy hero, then a form sheet with "Username or email", "Password" (with show and hide), "Forgot password?" (opens the site's reset page), "Log in", the privacy note, and "Create account on ScubaBoard ↗".
13. **`13-two-factor`:** a method picker (Authenticator app / Email code), six code boxes, "Trust this device", "Verify", and "Use a different method".
14. **`14-sign-up-web-sheet`:**
   - ScubaBoard's real `/register/` page in an in-app web view sheet, with a secure-domain header and an explainer line.
   - "Log in instead" in the footer.
   - Hand the session back to the app automatically when sign-up finishes. The page is the site's own; the placeholder blocks in the mockup are not a design for it.
15. **`15-search`:**
   - A focused field and scope chips (Everything / Threads / Posts / Members).
   - Removable filter chips (forum, sort) and a result count.
   - Results show the kind ("Thread" / "Post #56"), the forum, the title with matches highlighted in `actionTint`, a snippet, and "author · date · replies".
16. **`16-messages`:**
   - A compose button (action) and filters: All / Unread · 2 / Starred.
   - Rows: stacked avatars for groups, the title, participants, the last message, the time (red when unread), and an unread dot or star.
17. **`17-conversation`:**
   - Chat bubbles: others in `surface`, yours in harbour.
   - Day separators, "Read" receipts, and reactions on messages.
   - Composer: add, field, send.
   - The SDK brief said "messages in the same style as posts". The design deliberately uses bubbles for one-to-one chat, so check with the maintainer if in doubt.
18. **`18-media`:** category chips, a three-column grid with video length badges, and an "Upload" floating button. Thumbnails get a 1pt inner outline.
19. **`19-media-viewer`:**
   - A full-bleed image on a dark background, with Close and Share.
   - A bottom sheet with the author, category, age and views, a "Liked · 31" chip (your reaction in coral), a comment count, comments and an "Add a comment" field.
20. **`20-resources`:** filter chips and cards showing a monogram tile, name and version, tagline, a star rating in `action`, downloads and last updated. Resources require login.
21. **`21-settings`:**
   - Grouped lists: Account (profile and dive details, signature, privacy); Alerts and push (a toggle per alert type); App (appearance, text size, load images on cellular).
   - The unofficial notice sits at the bottom.
22. **`22-offline-empty-session-expired`** (three states in one frame):
   - **Offline:** a navy banner with Retry. Keep showing cached content.
   - **Empty:** an icon tile, "You're all caught up", a line of help, and one tonal action.
   - **Session expired:** a sheet reading "Please log in again" that keeps your place and draft, with "Log in and continue" and "Keep reading as guest".

**Not yet drawn, build from these patterns:**
- Resource detail
- New-thread fields: title, forum, prefix, tags and watch, in the composer sheet
- New conversation: recipients autocomplete
- Bookmarks with labels
- Followers and following
- Maintenance banner
- Captcha "Verify in browser" sheet, reusing the web sheet
- Rare "Might have posted, check the thread" state
- "Taking longer than usual" skeletons

---

## 6. Behaviour

- **Reading position:** remember the last read post for each thread. Open at the first unread. The jump pill cycles between first unread and latest. Show the "new since your last visit" divider.
- **Pace:** the SDK spaces requests at least 300 ms apart. Use skeletons and progressive loading, paginate (20 threads, 10 posts per page), and never fan out parallel fetches. Cache on screen aggressively.
- **Gestures always have a visible fallback:**
  - swipe a thread row: Mark read, Watch
  - long-press a post: React, Quote, Share, Copy link, Report
  - long-press a forum: Mark read, Watch
- **Undo over confirm:** "Marked as read · Undo". Confirm only actions that can't be reversed. Members can't delete posts, so there's no delete button.
- **Errors use the site's own sentences.** Uncertain sends show "Posted", "Not posted, try again", or "Might have posted, check the thread".
- **Haptics:** selection on tab change and reaction pick; success when a post lands; warning when a draft is discarded.
- **Motion:** use platform springs. Respect Reduce Motion by replacing slides with fades. Reduce Transparency switches glass to solid `surfaceRaised`.
- **Accessibility:**
  - Every icon-only button has a label that names the action ("Reply", "Watch forum").
  - Badges are announced with their counts.
  - Unread status is part of the row's accessibility label.
  - Test at the largest Dynamic Type size; rows grow and never clip.

---

## 7. Brand assets

| File | Use |
|---|---|
| `brand/app-icon/ios-default-1024.png` / `.svg` | iOS app icon, default appearance (square; iOS applies the mask) |
| `brand/app-icon/ios-dark-1024.*` | iOS dark appearance |
| `brand/app-icon/ios-tinted-1024.*` | iOS tinted appearance (white mark with the stripe cut out, on black) |
| `brand/app-icon/android-adaptive-foreground.svg` + `-background.svg` | Android adaptive icon layers (108dp canvas; mark inside the 66dp safe zone) |
| `brand/app-icon/android-monochrome.svg` | Android 13+ themed icon |
| `brand/app-icon/play-store-512.png` | Play Store listing |
| `brand/logo/scubatalk-symbol.svg` (+ `-1024.png`) | In-app symbol (Forums header, login) |
| `brand/logo/scubatalk-symbol-mono-navy.svg` / `-mono-white.svg` | One-colour uses, with the stripe cut out |
| `brand/logo/scubatalk-lockup-*.png` | Wordmark lockups: horizontal on white, on navy, and stacked (splash, store art) |
| `brand/web/favicon-32.png`, `apple-touch-icon-180.png` | scubatalk.app |

The logo construction is in `reference/decisions.md`. Never recolour the symbol: red bubble, white stripe. The only exceptions are the one-colour versions.

---

## 8. Files in `screens/source/`

These are the editable design-canvas sources for each screen (`*.dc.html`), from Claude's design canvas. They use a small template runtime, so they won't open as plain web pages. They're included so exact spacing, sizes and copy can be read straight from the markup (inline styles). The PNGs are the visual reference.
