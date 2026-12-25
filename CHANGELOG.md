# Changelog

What changed in each ScubaTalk build, in plain words. The App Store and Google Play "What's new" text and the TestFlight notes come from here. Add user-visible changes under **Unreleased** as you make them; when a build ships, rename the section to its version and build number, with the date.

## 1.3.2 (build 28), 2026-12-25

### Fixed

- Saving Preferences, including "Turn off ads", failed with "you don't have permission (HTTP 403)". ScubaBoard refuses several quick requests for the same page, so the app now leaves more time between them. Saving takes about two and a half seconds. The same fix covers the other account settings.
- Downloading a resource could show "Forbidden" when its link leads to a page with several files.

## 1.3.1 (build 27), 2026-12-24

### New

- Direct messages: when you've scrolled far back, a button takes you to the newest message.

### Changed

- A new reaction to one of your direct messages marks that conversation as unread, in Messages and its count on Feed and Me. The row says who reacted. Opening the conversation reads it.
- Earlier messages load a page at a time as you scroll up. The whole conversation never loads by itself.

### Fixed

- A long conversation could open at an old message and then load everything after it, if you had opened it from an alert or a link before. It now opens at the newest message.
- Opening a message from an alert goes to that message. In long conversations it could end up further down.
- Pulling down to refresh a conversation keeps the messages you had loaded.

## 1.3.0 (build 26), 2026-12-24

### New

- ScubaBoard's own ads now show in the feed, the Forums tab, forums and threads, as on its website. They come from the businesses that help keep the forum running; ScubaTalk earns nothing from them. "Why ads?" on each one explains.
- ScubaBoard Supporter and other member labels show on profiles, and supporters have a star on their avatar in threads and messages. If you're a supporter, your Me tab shows it too.
- Support ScubaBoard from the app: a new screen shows what supporting members get and ScubaBoard's memberships with their prices, and paying happens with ScubaBoard. Open it from the Me tab, App settings or "Why ads?". Now and then a small card at the end of a long thread mentions it ("No thanks" stops it for good). Members who already support ScubaBoard never see any of these.
- For supporting members: the Supporting Member Forum from the Me tab, a switch that turns off most ads (Account › Preferences), and your own title under your name (Account › Edit profile).
- ScubaBoard's own events, such as its Invasion trips, show in one card at the top of the Feed, at most once a day. Tap ✕ and it stays away until ScubaBoard has a new one. Nothing pops up.
- When a page has more than two tall ads, they take turns, so each advertiser gets the same share. ScubaBoard is told when an ad has been on screen or tapped, as its website does.
- Direct messages: react to a message, and see who reacted.
- ScubaBoard's staff have a "Staff member" label on their profile and posts, and a shield on their avatar.
- Me: "My messages" opens your direct messages and shows how many are unread.

### Changed

- Alerts about direct messages, such as reactions, moved out of the Alerts tab: they're in Messages, under "Alerts".
- Tapping a notification opens it on top of the list it belongs to, so Back goes to Messages or Alerts instead of wherever you were before.
- Direct messages and the chat room have the same text box style as threads, and suggest members when you type @ and a name.
- When ScubaBoard asks for a wait between messages or posts, the app counts down and then sends by itself.
- A conversation opens at its newest messages. Scroll up for earlier ones.
- Your activity and search results label direct messages, so you can tell them from public posts.
- App settings › Advanced: "Prefer IPv4 for ScubaBoard" is off by default, since ScubaBoard fixed its IPv6 address. If you have trouble connecting, try turning it on.

### Fixed

- Two-step login: on iPhone, the code boxes take a tap and open the keyboard again; on Android, long-press them to paste a code. Codes copied with a space ("123 456") paste whole.
- Two-step login: backup codes fit (the screen only took six digits), and the switch between authenticator app and email stays visible above the keyboard.
- The number on the app icon matches what's unread on ScubaBoard, and drops as you read. (Android shows one per notification.)
- Notifications go away once you've read what they're about, in the app or on the website.
- A second message sent soon after the first is no longer shown as "might have sent" when ScubaBoard had asked for a wait.
- A notification tapped while the app is closed opens what it's about, not Feed.
- Opening Messages or Alerts straight from a link while logged out no longer stays on "Checking your login…".
- No banner for a new message in the conversation you're looking at.
- Direct messages: the conversation stays in place when the keyboard opens and closes (feedback #115).
- Direct messages: new messages appear while the conversation is open, within seconds of a notification and otherwise within about 20 seconds (feedback #116).
- An alert about a reaction to a direct message opens the conversation at that message instead of the browser (feedback #117).

## 1.2.0 (build 24), 2026-12-22

### New

- Feed: "Mark all read" on the Unread tab marks every forum and thread read on ScubaBoard, after you confirm.
- Search: a Search button under the filters, and member suggestions as you type under "Posted by".
- Android: ScubaBoard links from email, messages and the browser can open in ScubaTalk (switch in onboarding and App settings, which opens Android's "Open by default" page).
- App settings › Advanced › Connection test: checks each of ScubaBoard's addresses from your phone, with a result you can copy and send us.
- ScubaTalk may ask for a rating now and then (the stores' own prompt, at most a few times a year); Me › Help › Rate ScubaTalk any time.

### Changed

- Me: tap your name to open your profile. New sections: Your activity (posts and threads, bookmarks, followers, following, your media and resources), Settings (Account, App settings), Help (suggest an idea, report a problem, contact us, rate ScubaTalk) and About.
- Forums: the media gallery and the resource library open from the top of the Forums tab.
- Account settings and sign out moved to Me › Account; version, What's New and the legal pages moved to Me › About.
- App settings (was Settings): new Advanced section with "Prefer IPv4 for ScubaBoard", the connection test and crash reports.
- Profile: no Settings button on your own profile.
- Every tab's title shows the ScubaTalk symbol.
- Resources: Download shows the file's name and size and asks first, then a progress bar with Cancel and a reminder to keep the screen open. Leaving the screen stops the download. Files come over the same IPv4-first connection as the rest of the app.

### Fixed

- ScubaBoard pages opened in the app, and on iPhone every connection, now try IPv4 first too, for networks where ScubaBoard's IPv6 address hangs (some mobile carriers). App settings › Advanced can turn this off.
- Resources: a file hosted on ScubaBoard downloads in the app and opens in the share sheet, instead of a browser that might not connect.
- Media: "Open on ScubaBoard" opens the page in the app.
- Search: searching by member alone works from the Search button and from "Show results" in the filters, and an unknown username says so. Errors name the member instead of showing empty quotes.
- Showing a post you hid now unhides it for good, and hiding a blocked member's post you'd shown collapses it again (feedback #108).
- Rows and cards no longer flash their pressed look while you scroll a list.
- The Feed and App settings tabs slide their highlight to the tab you pick.

## 1.1.4 (build 21), 2026-12-21

### New

- Resources: ones you've shared that are still waiting for a moderator show "Awaiting approval", in the list and on the resource page.

### Fixed

- Composer: the link button selects the "https://" placeholder, so pasting an address replaces it (before, the cursor landed after the closing bracket).
- What's New lists the changes since 1.1.0.

## 1.1.3 (build 20), 2026-12-21

### New

- What's New: after an update, a short sheet lists what changed, with links to the feedback posts behind each change. It never shows on a fresh install, and Settings > About > What's new opens it again.

### Fixed

- Android: the back button goes back a screen, and only leaves the app from the home screen. Some phones closed the app instead (Android's predictive back is off now).
- Feed: last posters' avatars show in All new and the other thread lists, instead of letters.
- Avatars and list thumbnails stay in memory while you scroll, so they don't flicker back in.

## 1.1.2 (build 19), 2026-12-21

### Fixed

- Alerts and Messages: unread rows stand out again. In light mode they were greyer than read ones, so they looked dimmed. Unread rows are now the brightest, and read alerts' text is muted.
- The reading-progress line around the reply bar sits evenly on its edge (no gap at the sides on Android, no thinner line at the bottom), and it's a soft blue that's a little easier to see.

## 1.1.1 (build 17), 2026-12-21

### Fixed

- Pictures attached to a post (the website's "Attachments" list) show under the post text. Tap one to open it full size.
- YouTube and other embedded videos that were missing from some posts show again.
- Settings: "Blocked members" opens the list of members you blocked, where you can unblock them, also when you're not logged in.
- Settings: words in the keyword filter are saved as you type, so they apply even if you leave Settings straight from the field.

## 1.1.0 (build 16), 2026-12-18

### New

- New posts show up in an open thread while you're on its last page, checked every 20 seconds. A "New posts" button takes you to them when they're below the screen.
- The end of a thread lists similar threads, like the website does.

### Fixed

- Android: the app connects to ScubaBoard even when ScubaBoard's IPv6 address isn't answering (seen on AT&T mobile data). It now tries IPv4 first and gives up on an address that doesn't answer within a few seconds.
- Editing a post that quotes someone keeps the quote linked to the original post, with the quoted member's name. Site drafts keep their quotes the same way.
- An edited post shows its new text as soon as you save, instead of a few seconds later. If the save fails, the old text comes back.
- Android: the reading-progress outline around the reply bar no longer loses its bottom edge.

## 1.0.0 (build 15), 2026-12-14

First release on the App Store, Google Play and as an APK on GitHub.

### New

- Threads always open at the top with the first post, then pick up at your first unread post (or the latest posts), with a "Jump to new" button when there's more below.
- Tapping a quote loads back to the original post on the same screen and highlights it, with a "Back to" button to return.
- Reading progress runs around the edge of the reply bar.
- Filters, reports, edit screens and the in-app browser open as sheets that start short and drag up to full screen.
- Edit profile: photo changes wait for Save, and leaving with unsaved changes asks first.
- Settings has "Suggest an idea" and "Report a problem", which open the ScubaTalk feedback board. Problem reports come with the app version and phone model filled in.
- Thread lists, the Feed, search results and a member's posts show how many posts each thread has.
- A thread's header shows its replies and, when you came from a list, its views.
- Search highlights your words in the post text too. Searching inside a thread shows each post's text, author and number instead of repeating the thread title.

### Fixed

- On the login screen, Next moves to the password field, and the field you're typing in stays above the keyboard at large text sizes.
- Notifications say what happened: "New follower", or the thread's title with who replied, quoted, mentioned or reacted, instead of "New alert at ScubaBoard". Notifications from the same thread are grouped.
- The reply box stays above the keyboard, and taps on the reply bar no longer reach the posts behind it.
- The app opens on Feed with the Feed tab selected.
- New chat messages show up within a few seconds while the chat is open, also right after you switch back from another app.
- In chat and in conversations, scrolling down pulls the keyboard away with your finger, as in Messages (on Android, scrolling hides it). Pulling down while typing no longer reloads the conversation.
- Tapping an alert marks it read.
- Guests see the Feed again.
- The status bar icons are readable in light mode on Android.
- Votes show downvote, score, upvote, with bigger arrows.
- New emoji no longer show as empty boxes.
- "Show earlier" in a thread keeps you where you are: the earlier posts appear above, and you scroll up to read them.
- The reading progress around the reply bar is a fainter, thinner line that shows while you scroll.
- The post counter reads "#81/98" and its menu lists "Start of the thread" first, then "Latest post".
- Jumping to a quoted post is quicker: the thread blinks to it instead of fading out and back.
- Closing a sheet or the reply box lowers the keyboard at the same time, not after.
- While you write a reply, the thread above still scrolls, and a tap on it closes the reply box (your draft is kept) instead of pressing a button behind it.
- The profile picture no longer disappears after adjusting the crop.

## 1.0.0 (build 12), 2026-12-13

First build from the public repository.
