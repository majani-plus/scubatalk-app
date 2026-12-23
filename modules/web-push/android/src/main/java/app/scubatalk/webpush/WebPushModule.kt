package app.scubatalk.webpush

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
      PushState.onTap = null
      PushState.openConversation = null
    }
    OnActivityEntersBackground { PushState.openConversation = null }

    // A notification tapped while the app runs; an earlier tap waits for takeTap.
    OnStartObserving("onTap") { PushState.onTap = { sendEvent("onTap", mapOf("url" to it)) } }
    OnStopObserving("onTap") { PushState.onTap = null }

    /** The page of a notification tapped before JS was listening, once. */
    Function("takeTap") { PushState.waitingTap.also { PushState.waitingTap = null } }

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

  private fun b64url(b: ByteArray) = Base64.encodeToString(b, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}
