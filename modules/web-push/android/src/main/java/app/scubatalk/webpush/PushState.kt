package app.scubatalk.webpush

/** What PushService and the running app tell each other. Same process, so plain fields do. */
object PushState {
  /** Intent extra on a tapped notification: the ScubaBoard page it's about. */
  const val EXTRA_URL = "app.scubatalk.push.URL"

  /** Title of the conversation on screen, if any: its new messages need no notification. */
  @Volatile var openConversation: String? = null

  /** Called for every push while the app runs. */
  @Volatile var onPush: (() -> Unit)? = null
}
