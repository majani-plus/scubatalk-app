package app.scubatalk.network

import java.net.Inet4Address
import java.net.InetAddress

/** "Prefer IPv4" (src/lib/network.ts), read for every connection so a change needs no restart. */
object Prefs {
  @Volatile var preferIpv4 = false // matches PREFER_IPV4_DEFAULT until JS calls setPreferIpv4 at start
}

/** IPv4 first while the setting is on, else the system's order. */
fun ordered(addresses: List<InetAddress>) = if (Prefs.preferIpv4) preferIpv4(addresses) else addresses

/**
 * IPv4 addresses first, then the rest, each group in the order DNS gave them. Nothing is dropped, so an
 * IPv6-only network still connects over IPv6.
 */
fun preferIpv4(addresses: List<InetAddress>): List<InetAddress> =
  addresses.sortedBy { if (it is Inet4Address) 0 else 1 }

/** The host of `CONNECT <host>:443 HTTP/1.x` when it is scubaboard.com or a subdomain, else null. */
fun connectHost(requestLine: String): String? {
  val m = Regex("""CONNECT (\S+):443 HTTP/1\.[01]""").matchEntire(requestLine.trim()) ?: return null
  val host = m.groupValues[1].lowercase()
  return host.takeIf { Regex("""([a-z0-9-]+\.)*scubaboard\.com""").matches(it) }
}
