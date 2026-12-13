package app.scubatalk.sitecookies

import android.webkit.CookieManager
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SiteCookiesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SiteCookies")

    // React Native's networking and WebView share android.webkit.CookieManager.
    AsyncFunction("clear") { hosts: List<String>, promise: Promise ->
      val manager = CookieManager.getInstance()
      val urls = hosts.flatMap { h -> listOf("https://$h", "https://www.$h", "https://$h/community/", "https://www.$h/community/") }
      for (url in urls) {
        val header = manager.getCookie(url) ?: continue
        for (pair in header.split(";")) {
          val name = pair.substringBefore("=").trim()
          if (name.isEmpty()) continue
          for (path in listOf("/", "/community/", "/community")) {
            manager.setCookie(url, "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=$path")
            manager.setCookie(url, "$name=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=$path; Domain=.${url.removePrefix("https://").substringBefore("/").removePrefix("www.")}")
          }
        }
      }
      manager.flush()
      promise.resolve(null)
    }

    AsyncFunction("names") { url: String ->
      val header = CookieManager.getInstance().getCookie(url) ?: return@AsyncFunction emptyList<String>()
      header.split(";").map { it.substringBefore("=").trim() }.filter { it.isNotEmpty() }
    }
  }
}
