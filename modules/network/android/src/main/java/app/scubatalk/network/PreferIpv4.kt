package app.scubatalk.network

import java.net.Inet4Address
import java.net.InetAddress

/**
 * IPv4 addresses first, then the rest, each group in the order DNS gave them. Nothing is dropped, so an
 * IPv6-only network still connects over IPv6.
 */
fun preferIpv4(addresses: List<InetAddress>): List<InetAddress> =
  addresses.sortedBy { if (it is Inet4Address) 0 else 1 }
