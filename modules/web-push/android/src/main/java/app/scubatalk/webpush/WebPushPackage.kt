package app.scubatalk.webpush

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

/**
 * Catches notification taps from the activity itself, not the module: when Android has ended the app but kept it in
 * the recent apps list, a tap recreates the old screen and then arrives as a new intent, before the module exists.
 */
class WebPushPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context) =
    listOf(
      object : ReactActivityLifecycleListener {
        override fun onCreate(activity: Activity, savedInstanceState: Bundle?) = PushState.opened(activity.intent)

        override fun onNewIntent(intent: Intent): Boolean {
          PushState.opened(intent)
          return false
        }
      }
    )
}
