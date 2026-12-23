# App Review notes (draft)

ScubaTalk is a free, open-source (MIT) client for the ScubaBoard forums, made by Majani Plus LLC. It is unofficial and not affiliated with ScubaBoard or Intermedia Publications, Inc. Source: https://github.com/majani-plus/scubatalk-app (public at launch).

- **Accounts:** the app doesn't create accounts. Members log in with their existing ScubaBoard account. The password goes only to scubaboard.com over HTTPS and isn't stored by the app; the session cookie stays in the device's cookie store and is erased by "Sign out and erase local data".
- **Servers:** we run no server that receives credentials or content. The optional push relay forwards notifications that are end-to-end encrypted for the device; it stores only a push token.
- **User-generated content:** members accept the ScubaTalk terms at sign-in. Every post has Report (to ScubaBoard's moderators, plus an email to hello@scubatalk.app) and hides immediately for the reporter; members can be blocked; a keyword filter hides matching posts. Contact: hello@scubatalk.app.
- **Third-party service (5.2.2):** ScubaBoard's terms don't restrict clients. We contacted the operator on <DATES>. If the rights holder objects, we'll withdraw the app. The app identifies itself in its User-Agent with a contact URL, and requests are paced.
- **Demo account:** <TO DECIDE: see docs/internal/PLAN.md §6>.
- **Crash reporting:** Sentry, on by default, can be turned off in Settings; no personal data.
- **Ads and supporting ScubaBoard:**

  Ads: the image ads are ScubaBoard's own, from the forum pages the app loads, shown at the request of ScubaBoard's Chairman. There is no ad network or advertising identifier, and Majani Plus earns nothing from them.

  Support ScubaBoard: members can see ScubaBoard's own supporting memberships (Me > Support ScubaBoard). ScubaBoard created them, sets the prices and is paid directly, on its own payment page in the browser. They support the forum community and belong to the member's ScubaBoard account on the website: a supporter badge, a members' forum, a custom title, more message and gallery space, and an option to turn off most ads. Majani Plus is not the seller, takes no payment, commission or referral fee, and sells no features of its own: ScubaTalk is free. Because the app shows the member's ScubaBoard account, benefits such as fewer ads and the members' forum apply in the app as well as on the website. Paying happens outside the app. If you need this handled differently, please tell us and we will change it.
