# ScubaTalk: app design brief

For whoever designs the ScubaTalk mobile app. It describes what ScubaBoard offers, what the app can do through the `scubatalk-client` SDK, and the constraints the design has to respect. There's no visual direction yet: that's the job.

## The product

**ScubaTalk** is a free, open-source (MIT) mobile app for **ScubaBoard** (scubaboard.com), the largest English-language scuba diving forum: about 12 forum categories, ~90 forums, decades of threads, plus a media gallery and a resources library. The site's own interface is dated and isn't built for phones. ScubaTalk is a modern, native, phone-first way to read and take part.

- **Platforms:** iOS and Android (React Native / Expo). Published by majani-plus. Website: scubatalk.app. Contact: hello@scubatalk.app.
- **Unofficial:** not affiliated with ScubaBoard. Say so plainly in onboarding and About.
- **Community-first:** no ads, no tracking, no promotion of other products.
- **Users:** recreational and technical divers, instructors, dive shops, travelers planning trips, gear buyers. Many are long-time members with strong habits; many are newcomers asking questions. Expect older readers too: legible type, generous tap targets, Dynamic Type and accessibility.
- **Tone:** calm, readable, trustworthy. The content is serious (safety, incidents, deco theory) as well as social (trip reports, photos). Reading comfort matters more than flash. Light and dark themes; dark is popular with divers reading at night or on boats.

## Accounts and sessions

| Flow | How it works | Design notes |
|---|---|---|
| **Browse as guest** | Most forums and threads are readable logged out. Resources and some pages need a login. | Let people read first. Prompt for login only when an action needs it ("Log in to reply"). |
| **Log in** | Username or email, plus password. Native form. | "Remember me" is implicit; the session lasts a year. Show "Forgot password?" (opens the site's reset page). |
| **Two-step verification** | Some accounts have 2FA: an authenticator app code, or an email code. A second screen after the password. | Pick a method (provider list), enter a 6-digit code, "trust this device" toggle. |
| **Sign up** | **Native sign-up isn't possible**: the site's registration uses reCAPTCHA. Open the site's own `/register/` page in an in-app web view, then hand the session to the app. | Design a clean "Create account on ScubaBoard" entry that opens a web sheet, and a smooth return to the app afterwards. |
| **Log out** | Clears the session. | In Settings. |
| **Session expired** | Can happen; the app can re-login silently with stored credentials, or ask the user. | A non-scary re-login prompt that keeps the user's place and any draft. |

## Main areas and what each can do

### 1. Forums (home and browse)

- **Forum list:** categories → forums. Each forum has a title, a description, thread and message counts, an **unread** indicator, its **last post** (thread title, user, avatar, time), and sub-forums.
- **Forum page:** paged thread list (20 per page). Each thread shows:
  - title and an optional **prefix** label: Info, Question, Review, Answered:, Closed:, In Process:, Sold!;
  - author and avatar, start date;
  - replies and views;
  - last reply (user and time);
  - status flags: **sticky**, **locked**, **unread**.
- **Filters and sort:** prefix, thread type (discussion / question / poll), last N days (7 → 365), order (last post, start date, title, replies, views, first-post reactions), ascending or descending.
- **Watch a forum:** get alerts for new threads, by alert and/or email. Mark a forum read.
- **New thread:** see Composer.

### 2. Threads

- **Header:** title, prefix, starter, start date, tags, breadcrumb to the forum, watch toggle.
- **Posts** (10 per page; ScubaBoard repeats the first post at the top of each page). Each post shows:
  - **author:** name, avatar (photo, or a colored letter if none), user title (e.g. "Registered", "Contributor"), and an "OP" badge for the thread starter;
  - **profile extras:** message count, reaction score, location, number of dives (e.g. "200 – 499");
  - date, post number (#1, #2…), "edited" marker, unread marker, online indicator;
  - **body:** rich content (see Content);
  - **reactions summary:** icons plus "jborg and Pisa" or "X, Y and 3 others". Tap to see who reacted.
- **Actions:**
  - react (8 types: **Like, Brilliant!, Bullseye!, Thanks, Funny, Sadness, Confusing, Disagree**), and remove the reaction;
  - reply, quote-reply, multi-quote;
  - bookmark (with a private note and labels);
  - report, share link, copy link;
  - **edit** your own post (only within 24 hours);
  - members **can't delete** their posts on ScubaBoard. Don't design a delete button for regular members.
- **Question threads (Q&A):**
  - each answer has **up/down votes** and a score, plus your vote state;
  - the thread starter can **mark a post as the solution**;
  - posts can be sorted by votes.
- **Navigation:** jump to the first unread post, jump to the latest, page through, open a specific post from a link.
- **Live updates:** new replies can be loaded into an open thread.

### 3. Composer (reply, new thread, DM, comment)

- **Rich text:** bold, italic, underline, strikethrough, links, lists, quotes, headings, code blocks with a language, spoilers, inline code. Markdown input is supported too (the app can offer a Markdown-friendly editor).
- **@mentions:** autocomplete members while typing (search by name prefix).
- **Images and attachments:** pick photos and upload them before posting, shown inline. Limit 64 MB per file.
- **Preview** exactly as the site will render it, before posting.
- **Drafts** saved to the site, so they sync across devices for thread replies.
- **New thread** adds: title, forum, prefix, tags, watch toggle.
- **Errors to design for:**
  - **flood control** ("wait 28 seconds"): show a countdown;
  - edit window passed;
  - missing title;
  - unknown DM recipient.
- **Uncertain sends:** the SDK checks whether a post actually landed after a network drop and never double-posts. The UI only needs "Posted", "Not posted, try again", or a rare "Might have posted, check the thread".

### 4. Search

- Keywords, with optional filters: member(s), titles only, a specific thread, or specific forums; order by relevance or date.
- **Results** (20 per page): title, prefix, kind ("Thread" or "Post #56"), snippet with matches, author, date, forum.
- **"Find all content by member"** and "threads by member" from a profile.
- **Tags** exist (e.g. "gas density", "rebreather", "trimix").

### 5. What's new / feeds

- **New posts:** recently active threads across the site.
- **Unread posts:** threads with replies you haven't read.
- **Watched threads**, **watched forums**.
- **Latest activity:** "X replied to the thread Y", with a snippet.
- **New media**, **new resources**.

### 6. Alerts (notifications inbox)

- Each alert shows the actor (name, avatar), text ("crofrog quoted your post in the thread …"), time, read/unread, and a target link that opens in-app (thread or post, profile, media, resource).
- **Unread badge counts** for alerts and DMs, updated with every request.
- Mark one read or unread; mark all read.
- **Push notifications** are possible (Web Push, through a small relay). The 26 alert types include: quotes, mentions, replies in watched threads, new threads in watched forums, reactions, new followers, DM reactions, media comments and mentions, resource updates and reviews.
- **Per-type settings:** in-app alert on/off and push on/off for each type.

### 7. Direct messages (conversations)

- **Inbox:** title, participants, starter, start date, replies, last message (user and time), unread, locked, starred. Filters: starred, unread.
- **Conversation:** messages in the same style as posts, with a reply box.
- **Start a conversation:** recipients (autocomplete), title, message, options (allow others to invite, lock).
- Star/unstar, mark read/unread, leave (optionally ignoring future messages).

### 8. Members and profiles

- **Profile:**
  - avatar, banner, name, user title, location;
  - joined date, last seen;
  - message count, reaction score, media count;
  - "Find content" and "Send direct message" buttons;
  - Follow and Ignore.
- **Dive profile fields** (shown on profiles, editable in settings):
  - gender, occupation;
  - certification agencies, certification level, certification history;
  - number of logged dives (ranges), dive classification (new diver, vacation diver, experienced, technical…), years certified;
  - dive history, dive equipment;
  - rebreather type, experience, diving rebreathers since;
  - social links (Facebook, Instagram, X/Twitter, TikTok, YouTube, LinkedIn, Skype).
- **Lists:** followers and following.
- **Ignored members:** their content is hidden.

### 9. Media gallery

- **Browse:** latest media (thousands of pages), categories (member galleries, anemones, animals, caves/caverns/cenotes, cephalopods…), albums, a member's media. Grid of thumbnails, with types image, video, embed (YouTube) and album.
- **Media item:** full image (or video/embed), title, description, author, date, category or album, views, reactions, **comments** (comment box).
- **Upload:** pick a photo → choose a category or your album → title and description.
- React to media.

### 10. Resources (library)

- Mostly dive software, tools and documents: icon, title, version, tag line, author, rating, downloads, updated date, watched flag. Browse by category, by author.
- **Resource page:** description (rich content), author, category, downloads, views, first release, last update, rating, tabs (Overview, Updates, Reviews, History), and a "Download" or "Go to download" button.
- **Authors** can edit (with a preview first) and post version updates. Others can review (1–5 stars) and watch.
- Requires login.

### 11. Settings and account

- **Profile:** location, website, "about you" (rich text), dive profile fields, avatar (crop), banner.
- **Signature:** rich text shown under your posts.
- **Preferences:** time zone, style/theme preference, language, email on new DM, auto-watch threads you create or reply to, show signatures, plus per-alert-type alert and push toggles.
- **Privacy:**
  - visible online, show activity;
  - who can view your profile, see your news feed, send you DMs, or view your identities (everyone / members / people you follow / nobody).
- **Account:** change password, change email.
- **Lists:** following, ignored, bookmarks (with label filter).
- **App-only settings** (not on the site): theme, text size, image loading on cellular, push notifications on/off, about/licenses/unofficial notice.

## Content: what posts contain

Posts come to the app as a structured tree. Design a component for each.

| Block | Examples / notes |
|---|---|
| Paragraph | most text; can be centered or indented |
| Heading | levels 2–4 |
| **Quote** | quoted post with author name, tap to jump to the original; quotes nest |
| **Spoiler** | collapsed, with an optional title, "tap to reveal" |
| Code block | monospace, language label (javascript, python, bash…) |
| Lists | bulleted and numbered, nested |
| **Image** | inline photos and attachments, tap for full screen; known size often available |
| **Video embed** | YouTube etc., with a thumbnail |
| Link preview card | title, description, image, site |
| Table | e.g. gas tables (Gas \| MOD) |
| Horizontal rule | |

Inline: **bold**, *italic*, underline, strikethrough, inline code, colored text, links (in-app for ScubaBoard links, browser for others), **@mentions** (tap → profile), emoji and smilies, line breaks.

Real-world content includes long technical posts (deco theory, gas density), photo-heavy trip reports, gear-for-sale threads, accident and incident discussions, and short social replies.

## States and errors to design

| Situation | Suggested treatment |
|---|---|
| Offline / network error | inline banner with retry; keep showing cached content |
| Slow / timeout | skeletons, then "Taking longer than usual" |
| Flood control | countdown on the send button ("Try again in 28s") |
| No permission (edit window passed, own post, locked thread) | show the site's own sentence |
| Not found / deleted | friendly empty state |
| Login required | inline prompt, not a hard wall |
| Session expired | re-login sheet that keeps your place and draft |
| Site under maintenance | banner |
| Cloudflare / captcha challenge (rare) | "Verify in browser" sheet (web view), then continue |
| Empty states | no alerts, no DMs, no bookmarks, no search results, no unread |

## Constraints

- **Pace:** every request goes to the real site, spaced at least 300 ms apart. Design for progressive loading and pagination (not infinite parallel fetching). Cache aggressively on screen.
- **Rules are the site's:** the app doesn't add or enforce rules; the site's messages are shown as they are.
- **Not available to regular members:** deleting posts, editing after 24 h, creating polls (voting may exist), profile posts (wall), DM invites.
- **Out of scope for v1:** moderation tools, site chat, trader feedback, native registration.
- **Attribution:** "Unofficial app for ScubaBoard" in About and onboarding. Content and usernames belong to ScubaBoard and its members.

## Suggested screens to mock up

1. Onboarding (unofficial notice, browse as guest or log in)
2. Login, 2FA code, sign-up web sheet
3. Home: forums list with unread markers, or a "New posts" feed; decide the default
4. Forum: thread list with prefixes, sticky/locked/unread, filters sheet
5. Thread: posts with author cards, rich content, reactions bar, quote blocks, Q&A votes and solution badge
6. Reaction picker, and the "who reacted" sheet
7. Composer: rich text/Markdown, @mention autocomplete, photo attachments, preview, flood-control countdown
8. Search, with filters and results
9. Alerts inbox, with unread badges
10. DMs: inbox, conversation, new conversation
11. Profile, with dive profile fields; followers/following
12. Media gallery: grid, media viewer with comments, upload flow
13. Resources: list, detail
14. Settings: profile edit (dive fields), preferences with notification toggles per type, privacy, signature, bookmarks
15. Error and empty states

Tab bar idea to evaluate: **Forums · New · Search · Alerts · Me** (DMs reachable from Alerts or Me).
