package app.scubatalk.push

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Base64
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import app.scubatalk.webpush.PushState
import app.scubatalk.webpush.WebPushKeys
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject

/**
 * FCM data messages from the ScubaTalk relay (copied in by plugins/with-push.js).
 * `wp`: ScubaBoard's still-encrypted Web Push body; decrypt with the device key and show it.
 * `blob`: too large to inline (ScubaBoard pads pushes to ~3 KB); a one-time relay URL holding the same
 *   encrypted bytes. Fetch, then decrypt. `fetch=1` alone (older relay) or a failed fetch: a generic notice.
 * No keys (push turned off, relay not yet told) or a body we can't decrypt: show nothing.
 */
class PushService : FirebaseMessagingService() {
  override fun onMessageReceived(message: RemoteMessage) {
    if (!WebPushKeys.hasKeys(this)) return
    val wp = message.data["wp"]?.let { Base64.decode(it, Base64.DEFAULT) }
    if (wp == null && message.data["fetch"] != "1") return
    val encrypted = wp ?: message.data["blob"]?.let(::download)
    val json =
      encrypted?.let {
        runCatching { JSONObject(String(WebPushKeys.decrypt(this, it))) }.getOrNull() ?: return
      }
    val text = json?.let { j -> j.optString("body").ifEmpty { j.optString("message") } }.orEmpty()
    // "New alert at ScubaBoard" / "bob-majani is now following you" -> "New follower" / "bob-majani is now …"
    val shown =
      if (text.isEmpty()) PushText("ScubaTalk", "New activity on ScubaBoard", null)
      else PushFormat.format(json?.optString("title").orEmpty(), text)
    // Debuggable (dev) builds only, for collecting XenForo's wording: recognised sentences log as "matched"
    // (no names); unrecognised ones log in full, since that's the sample a new rule needs.
    if (json != null && (applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
      val said = if (shown.group == null) text else "matched"
      Log.d("ScubaTalkPush", "keys=${json.keys().asSequence().sorted().toList()} title=${json.optString("title")} url=${json.optString("url")} body=$said")
    }
    val url = json?.optString("url")?.ifEmpty { null }
    PushState.onPush?.invoke()
    // The conversation is on screen and shows the message itself. A reaction still notifies.
    val onScreen = shown.title == PushState.openConversation && url?.contains("/direct-messages/") == true
    if (onScreen && !shown.body.contains(" reacted to ")) return
    show(shown, url)
  }

  /**
   * The relay's one-time URL: https on the relay's own host (from the manifest), no redirects, at most
   * 8 KB. Null on any failure, which falls back to the generic notice.
   */
  private fun download(url: String): ByteArray? =
    runCatching {
      val target = URL(url)
      val relay =
        packageManager.getApplicationInfo(packageName, PackageManager.GET_META_DATA).metaData?.getString(RELAY_HOST)
      if (target.protocol != "https" || relay.isNullOrEmpty() || target.authority != relay) return null
      val conn = target.openConnection() as HttpURLConnection
      conn.instanceFollowRedirects = false
      conn.connectTimeout = 5000
      conn.readTimeout = 5000
      try {
        if (conn.responseCode != 200) return null
        // readNBytes needs API 33; read by hand and give up past the cap.
        conn.inputStream.use { input ->
          val out = java.io.ByteArrayOutputStream()
          val buf = ByteArray(2048)
          while (true) {
            val n = input.read(buf)
            if (n < 0) break
            out.write(buf, 0, n)
            if (out.size() > MAX_BLOB) return null
          }
          out.toByteArray()
        }
      } finally {
        conn.disconnect()
      }
    }.getOrNull()

  // The token can rotate here. The app compares the current token with the registered one on launch
  // and updates the relay (syncPushToken in src/features/push/push.ts), so nothing to do now.
  override fun onNewToken(token: String) {}

  private fun show(text: PushText, url: String?) {
    val manager = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(CHANNEL) == null) {
      manager.createNotificationChannel(NotificationChannel(CHANNEL, "Alerts", NotificationManager.IMPORTANCE_HIGH))
    }
    // The page goes in an extra, not as a link: the web-push module hands it to the app as a notification tap.
    val launch = packageManager.getLaunchIntentForPackage(packageName) ?: return
    val open =
      Intent(Intent.ACTION_MAIN).apply {
        url?.let { putExtra(PushState.EXTRA_URL, it) }
        component = launch.component
        flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
      }
    val id = (System.currentTimeMillis() % Int.MAX_VALUE).toInt()
    val tap = PendingIntent.getActivity(this, id, open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    // The app reads these back to take away notifications about what's been read (src/features/push/unread.ts).
    fun about(summary: Boolean) =
      Bundle().apply {
        putString("url", url)
        putString("group", text.group)
        putBoolean("summary", summary)
      }
    fun builder(summary: Boolean) =
      NotificationCompat.Builder(this, CHANNEL)
        .addExtras(about(summary))
        // ponytail: app icon as the status-bar icon; add a monochrome notification_icon drawable for a crisp one.
        .setSmallIcon(applicationInfo.icon)
        .setAutoCancel(true)
        .setContentIntent(tap)
    val notification =
      builder(false)
        .setContentTitle(text.title)
        .setContentText(text.body)
        .setStyle(NotificationCompat.BigTextStyle().bigText(text.body))
        .apply { text.group?.let { setGroup(GROUP + it) } }
        .build()
    // Silently dropped when the user hasn't granted POST_NOTIFICATIONS (Android 13+).
    runCatching {
      val nm = NotificationManagerCompat.from(this)
      nm.notify(id, notification)
      // Grouping needs a summary; Android 7+ draws it from the children, so it only has to exist (one per thread).
      text.group?.let {
        val summary =
          builder(true)
            .setContentTitle(text.title)
            .setGroup(GROUP + it)
            .setGroupSummary(true)
            .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN)
            .build()
        nm.notify(GROUP + it, 0, summary)
      }
    }
  }

  private companion object {
    const val CHANNEL = "alerts"
    const val GROUP = "app.scubatalk.push."
    const val RELAY_HOST = "app.scubatalk.push.RELAY_HOST"
    const val MAX_BLOB = 8192
  }
}
