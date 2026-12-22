package app.scubatalk.network

import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.SocketTimeoutException
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import kotlin.concurrent.thread

class NetworkModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ScubaTalkNetwork")

    Function("setPreferIpv4") { on: Boolean -> Prefs.preferIpv4 = on }

    /** Before the first web view: route it through the proxy. Resolves when that's in effect (or not possible). */
    AsyncFunction("prepareWebView") { promise: Promise ->
      WebProxy.apply { promise.resolve(null) }
    }.runOnQueue(Queues.MAIN)

    /** Each of the host's addresses on its own: TCP connect, then a TLS handshake (SNI = host). */
    AsyncFunction("connectionTest") { host: String, promise: Promise ->
      thread {
        try {
          promise.resolve(InetAddress.getAllByName(host).map { test(it, host) })
        } catch (e: Exception) {
          promise.resolve(emptyList<Map<String, Any>>())
        }
      }
    }
  }

  private fun test(address: InetAddress, host: String): Map<String, Any> {
    val r = mutableMapOf<String, Any>(
      "family" to if (address is Inet4Address) "IPv4" else "IPv6",
      "address" to address.hostAddress.orEmpty(),
      "tcp" to false,
      "tls" to false,
    )
    val start = System.currentTimeMillis()
    val ms = { (System.currentTimeMillis() - start).toInt() }
    val socket = Socket()
    try {
      socket.connect(InetSocketAddress(address, 443), TIMEOUT_MS)
      r["tcp"] = true
      r["tcpMs"] = ms()
      socket.soTimeout = TIMEOUT_MS
      val tls = (SSLSocketFactory.getDefault() as SSLSocketFactory).createSocket(socket, host, 443, true) as SSLSocket
      tls.use { it.startHandshake() }
      r["tls"] = true
    } catch (e: Exception) {
      // Not e.toString(): it names this phone's own address, which doesn't belong in a copied report.
      r["error"] = if (e is SocketTimeoutException) "timed out" else e.message?.substringAfterLast(": ") ?: e.javaClass.simpleName
    } finally {
      r["ms"] = ms()
      runCatching { socket.close() }
    }
    return r
  }

  private companion object {
    const val TIMEOUT_MS = 8_000
  }
}
