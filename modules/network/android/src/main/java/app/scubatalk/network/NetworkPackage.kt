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
 * Android only. React Native 0.88 ships OkHttp 4.9.2, which tries a host's addresses one at a time with
 * no "Happy Eyeballs" race, and React Native sets no connect timeout. When ScubaBoard's IPv6 address
 * stops answering (as it did in December 2026), requests sit on it until Android's TCP timeout, longer
 * than the SDK's 15 s attempt, so they fail even though IPv4 works. iOS races the two on its own.
 *
 * This sets React Native's OkHttp client factory, which expo/fetch (all SDK requests), expo-image and
 * React Native's own networking build their clients from:
 *   - IPv4 addresses are tried first (IPv6 stays as a fallback);
 *   - a connect attempt gives up after [CONNECT_TIMEOUT_S] per address, so the fallback fits in one
 *     SDK attempt.
 * Everything else matches React Native's default client: its cookie jar container (expo/fetch casts to
 * it) and the 10 MB HTTP cache, shared by all clients instead of opened once per client.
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
        }
      },
    )

  private object Ipv4FirstDns : Dns {
    override fun lookup(hostname: String) = preferIpv4(Dns.SYSTEM.lookup(hostname))
  }

  private companion object {
    const val CONNECT_TIMEOUT_S = 7L
    const val CACHE_BYTES = 10L * 1024 * 1024
  }
}
