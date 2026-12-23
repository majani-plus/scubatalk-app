package app.scubatalk.webpush

import android.content.Intent
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WebPushModule : Module() {
  private val context
    get() = appContext.reactContext ?: error("React context lost")

  override fun definition() = ModuleDefinition {
    Name("WebPush")

    Events("onPush", "onTap")

    OnCreate { PushState.onPush = { sendEvent("onPush") } }
    OnDestroy {
      PushState.onPush = null
      PushState.openConversation = null
    }
    OnActivityEntersBackground { PushState.openConversation = null }

    // A notification tapped while the app runs; one that started the app waits for takeTap.
    OnNewIntent { intent -> urlOf(intent)?.let { sendEvent("onTap", mapOf("url" to it)) } }

    /** The page of the notification that started the app, once. */
    Function("takeTap") { appContext.currentActivity?.intent?.let(::urlOf) }

    Function("setOpenConversation") { title: String? -> PushState.openConversation = title }

    AsyncFunction("generateKeys") {
      val (p256dh, auth) = WebPushKeys.generate(context)
      mapOf("p256dh" to b64url(p256dh), "auth" to b64url(auth))
    }

    AsyncFunction("deleteKeys") { WebPushKeys.delete(context) }

    /** Standard base64 aes128gcm body in, plaintext (XenForo's JSON) out. */
    AsyncFunction("decrypt") { body: String ->
      String(WebPushKeys.decrypt(context, Base64.decode(body, Base64.DEFAULT)), Charsets.UTF_8)
    }
  }

  /** Reads and removes the tapped page. Reopening from the recent apps list repeats an old intent: not a tap. */
  private fun urlOf(intent: Intent): String? {
    val url = intent.getStringExtra(PushState.EXTRA_URL) ?: return null
    intent.removeExtra(PushState.EXTRA_URL)
    return url.takeIf { intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0 }
  }

  private fun b64url(b: ByteArray) = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}
