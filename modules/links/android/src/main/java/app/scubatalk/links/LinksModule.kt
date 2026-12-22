package app.scubatalk.links

import android.content.Intent
import android.content.pm.verify.domain.DomainVerificationManager
import android.content.pm.verify.domain.DomainVerificationUserState
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private val HOSTS = listOf("scubaboard.com", "www.scubaboard.com")

class LinksModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Links")

    // Android 12+: unverified app links open in the app only once the user selects the domain under
    // "Open by default". Older versions show a chooser by themselves, so there is nothing to report.
    Function("getState") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@Function mapOf("supported" to false)
      val context = appContext.reactContext ?: return@Function mapOf("supported" to false)
      val manager = context.getSystemService(DomainVerificationManager::class.java)
        ?: return@Function mapOf("supported" to false)
      val state = try {
        manager.getDomainVerificationUserState(context.packageName)
      } catch (e: Exception) {
        null
      } ?: return@Function mapOf("supported" to false)
      val hosts = state.hostToStateMap
      val enabled = state.isLinkHandlingAllowed && HOSTS.all {
        val s = hosts[it]
        s == DomainVerificationUserState.DOMAIN_STATE_SELECTED || s == DomainVerificationUserState.DOMAIN_STATE_VERIFIED
      }
      mapOf("supported" to true, "enabled" to enabled)
    }

    Function("openSettings") {
      val context = appContext.reactContext ?: return@Function null
      val pkg = Uri.parse("package:${context.packageName}")
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
        Intent(Settings.ACTION_APP_OPEN_BY_DEFAULT_SETTINGS, pkg)
      else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg)
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      try {
        context.startActivity(intent)
      } catch (e: Exception) {
        context.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
      null
    }
  }
}
