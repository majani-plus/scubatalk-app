package app.scubatalk.network

import android.util.Log
import androidx.webkit.ProxyConfig
import androidx.webkit.ProxyController
import androidx.webkit.WebViewFeature

/**
 * Points the app's web views at [ConnectProxy] for scubaboard.com and its subdomains only. Main thread; done
 * once, when the first web view is about to open ([NetworkModule.prepareWebView]), so app launch doesn't pay
 * for loading the WebView provider. Old WebViews without reverse bypass keep their normal connections.
 */
internal object WebProxy {
  @Volatile var port: Int? = null
  private var applied = false

  fun apply(done: () -> Unit) {
    val p = port
    if (applied || p == null ||
      !WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE) ||
      !WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE_REVERSE_BYPASS)
    ) {
      done()
      return
    }
    val config = ProxyConfig.Builder()
      .addProxyRule("127.0.0.1:$p")
      .addBypassRule("scubaboard.com")
      .addBypassRule("*.scubaboard.com")
      .setReverseBypassEnabled(true) // the "bypass" list is the only hosts that use the proxy
      .build()
    ProxyController.getInstance().setProxyOverride(config, { it.run() }) {
      applied = true
      Log.i("ScubaTalkNetwork", "web view proxy on 127.0.0.1:$p")
      done()
    }
  }
}
