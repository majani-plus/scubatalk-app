# Security Policy

## Reporting a vulnerability

Please don't open a public issue. Use GitHub's **Report a vulnerability** button (Security > Advisories) on this repository, or email **hello@scubatalk.app**. You'll get a reply within a week.

Relevant reports include:

- Session cookies or credentials leaking: logs, crash reports, cache, or requests to any host other than scubaboard.com.
- Script injection or unsafe rendering of forum content (posts, signatures, messages).
- Links or deep links that open unexpected screens or send data off the device.
- Push notifications decrypted or delivered to the wrong device.
- Dependency vulnerabilities that affect the app.

Problems in parsing or site requests may belong to the [ScubaTalk SDK](https://github.com/majani-plus/scubatalk-client/security); problems with the relay to [scubatalk-push-relay](https://github.com/majani-plus/scubatalk-push-relay/security). If unsure, report here.

## How the app handles your data

- Your password goes only to scubaboard.com. The session lives in the device's native cookie store and is erased by "Sign out and erase local data".
- There are no analytics. Crash reports (Sentry) are on by default, can be turned off in Settings, and contain no cookies, content, user id or URLs with ids.
- The optional push relay stores only the device's platform, push token and a hash of its manage key; notifications are end-to-end encrypted for the device, and the relay can't read them.
