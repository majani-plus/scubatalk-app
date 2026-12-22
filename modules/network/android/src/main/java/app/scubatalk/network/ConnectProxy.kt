package app.scubatalk.network

import android.util.Log
import java.io.InputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/**
 * `CONNECT` proxy on 127.0.0.1 for the web view (see NetworkPackage). Other apps on the device can reach a
 * loopback port too, so it tunnels nothing but `scubaboard.com:443` and its subdomains: never an open relay.
 * It doesn't look inside the tunnel (TLS runs end to end between the web view and the site).
 */
object ConnectProxy {
  private const val TAG = "ScubaTalkNetwork"
  const val CONNECT_TIMEOUT_MS = 7_000

  /** Starts listening on an ephemeral port and returns it. */
  fun start(): Int {
    val server = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
    thread(isDaemon = true, name = "scubatalk-proxy") {
      while (true) {
        val client = runCatching { server.accept() }.getOrNull() ?: continue
        thread(isDaemon = true) { handle(client) }
      }
    }
    return server.localPort
  }

  private fun handle(client: Socket) {
    var upstream: Socket? = null
    try {
      client.soTimeout = 10_000 // for the request head
      val head = readHead(client.getInputStream()) ?: return
      val host = connectHost(head.lineSequence().first())
      if (host == null) return reply(client, "403 Forbidden")
      upstream = open(host) ?: return reply(client, "502 Bad Gateway")
      client.soTimeout = 0
      client.getOutputStream().write("HTTP/1.1 200 Connection Established\r\n\r\n".toByteArray())
      val up = upstream
      thread(isDaemon = true) { copy(up.getInputStream(), client, up) }
      copy(client.getInputStream(), up, client)
    } catch (_: Exception) {
    } finally {
      runCatching { client.close() }
      runCatching { upstream?.close() }
    }
  }

  /** Tries each address in [ordered] order, [CONNECT_TIMEOUT_MS] each. */
  private fun open(host: String): Socket? {
    val started = System.currentTimeMillis()
    val addresses = ordered(InetAddress.getAllByName(host).toList())
    Log.i(TAG, "CONNECT $host, prefer IPv4 ${Prefs.preferIpv4}: ${addresses.map { it.hostAddress }}")
    for (address in addresses) {
      val s = Socket()
      try {
        s.connect(InetSocketAddress(address, 443), CONNECT_TIMEOUT_MS)
        Log.i(TAG, "CONNECT $host -> ${address.hostAddress} in ${System.currentTimeMillis() - started} ms")
        return s
      } catch (e: Exception) {
        Log.i(TAG, "connect ${address.hostAddress} failed: $e")
        runCatching { s.close() }
      }
    }
    return null
  }

  /** The request head up to the blank line, at most 8 KB. */
  private fun readHead(input: InputStream): String? {
    val buf = StringBuilder()
    while (buf.length < 8192) {
      val b = input.read()
      if (b < 0) return null
      buf.append(b.toChar())
      if (buf.endsWith("\r\n\r\n")) return buf.toString()
    }
    return null
  }

  private fun reply(client: Socket, status: String) =
    client.getOutputStream().write("HTTP/1.1 $status\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())

  /** Copies until either side closes, then closes both (which ends the other direction's copy). */
  private fun copy(from: InputStream, to: Socket, other: Socket) {
    try {
      from.copyTo(to.getOutputStream())
    } catch (_: Exception) {
    } finally {
      runCatching { to.close() }
      runCatching { other.close() }
    }
  }
}
