package app.scubatalk.network

import android.app.Application
import android.content.Context
import com.facebook.react.modules.network.OkHttpClientProvider
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import java.io.File
import java.util.concurrent.TimeUnit
import okhttp3.Cache
import okhttp3.Dns

/**
 * ScubaBoard's IPv6 address stopped answering in December 2026, and on some networks (AT&T mobile data) the
 * IPv6 handshake completes and then stalls. While "Prefer IPv4" is on ([Prefs], set from src/lib/network.ts),
 * every connection the app makes to scubaboard.com tries IPv4 first; off, the system's order.
 *
 * - React Native's OkHttp client factory, which expo/fetch (all SDK requests), expo-image and React Native's
 *   own networking build their clients from: an IPv4-first [Dns] (it reads the flag on every lookup) and a
 *   connect timeout of [CONNECT_TIMEOUT_S] per address, so the fallback fits in one SDK attempt (React Native
 *   0.88's OkHttp 4.9.2 tries addresses one at a time and sets no connect timeout). Everything else matches
 *   React Native's default client: its cookie jar container (expo/fetch casts to it) and the 10 MB HTTP
 *   cache, shared by all clients instead of opened once per client.
 * - The web view (the `/web` sheet): Chromium does its own DNS, so it goes through [ConnectProxy] on
 *   127.0.0.1, for scubaboard.com and its subdomains only (reverse bypass), when the WebView supports it.
 *   Set up by [WebProxy] when the sheet first opens, not at launch: it loads the WebView provider on the
 *   main thread.
 *
 * Custom Tabs (the system browser) can't be covered; the app opens ScubaBoard pages in the web view instead.
 * To remove the workaround: delete modules/network (and the calls in src/lib/network.ts).
 */
class NetworkPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(
      object : ApplicationLifecycleListener {
        override fun onCreate(application: Application) {
          val cache = Cache(File(application.cacheDir, "http-cache"), CACHE_BYTES)
          OkHttpClientProvider.setOkHttpClientFactory {
            OkHttpClientProvider.createClientBuilder()
              .cache(cache)
              .dns(Ipv4FirstDns)
              .connectTimeout(CONNECT_TIMEOUT_S, TimeUnit.SECONDS)
              .build()
          }
          WebProxy.port = runCatching { ConnectProxy.start() }.getOrNull()
        }
      },
    )

  private object Ipv4FirstDns : Dns {
    override fun lookup(hostname: String) = ordered(Dns.SYSTEM.lookup(hostname))
  }

  private companion object {
    const val CONNECT_TIMEOUT_S = 7L
    const val CACHE_BYTES = 10L * 1024 * 1024
  }
}
