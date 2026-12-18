package app.scubatalk.network

import java.net.InetAddress
import org.junit.Assert.assertEquals
import org.junit.Test

class PreferIpv4Test {
  private fun ip(s: String) = InetAddress.getByName(s) // literals only: no DNS lookup

  private val v6a = ip("2a02:247a:233:1800:1::1")
  private val v6b = ip("2001:db8::2")
  private val v4a = ip("85.215.43.64")
  private val v4b = ip("192.0.2.7")

  @Test fun ipv4First() = assertEquals(listOf(v4a, v6a), preferIpv4(listOf(v6a, v4a)))

  @Test fun keepsOrderWithinEachFamily() =
    assertEquals(listOf(v4a, v4b, v6a, v6b), preferIpv4(listOf(v6a, v4a, v6b, v4b)))

  @Test fun ipv6OnlyStaysIntact() = assertEquals(listOf(v6a, v6b), preferIpv4(listOf(v6a, v6b)))

  @Test fun ipv4OnlyStaysIntact() = assertEquals(listOf(v4a, v4b), preferIpv4(listOf(v4a, v4b)))

  @Test fun empty() = assertEquals(emptyList<InetAddress>(), preferIpv4(emptyList()))
}
