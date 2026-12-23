package app.scubatalk.webpush

import android.content.Intent

/** What PushService and the running app tell each other. Same process, so plain fields do. */
object PushState {
  /** Intent extra on a tapped notification: the ScubaBoard page it's about. */
  const val EXTRA_URL = "app.scubatalk.push.URL"

  /** The page of a notification tapped before JS was listening, until JS takes it. */
  @Volatile var waitingTap: String? = null

  /** Called with the page of a tapped notification while JS is listening. */
  @Volatile var onTap: ((String) -> Unit)? = null

  /** Title of the conversation on screen, if any: its new messages need no notification. */
  @Volatile var openConversation: String? = null

  /** Called for every push while the app runs. */
  @Volatile var onPush: (() -> Unit)? = null

  /** Reads and removes the tapped page. Reopening from the recent apps list repeats an old intent: not a tap. */
  fun opened(intent: Intent?) {
    val url = intent?.getStringExtra(EXTRA_URL) ?: return
    intent.removeExtra(EXTRA_URL)
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0) return
    onTap?.invoke(url) ?: run { waitingTap = url }
  }
}
