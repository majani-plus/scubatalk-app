package app.scubatalk.webpush

import java.util.Base64
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

/** RFC 8291 Appendix A. */
class WebPushCryptoTest {
  private fun b(s: String) = Base64.getUrlDecoder().decode(s)

  private val uaPrivate = b("q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94")
  private val uaPublic = b("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4")
  private val auth = b("BTBZMqHH6r4Tts7J_aSIgg")
  private val body =
    b(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
    )

  @Test
  fun decryptsRfcVector() {
    val plain = WebPushCrypto.decrypt(body, uaPrivate, uaPublic, auth)
    assertEquals("When I grow up, I want to be a watermelon", String(plain, Charsets.UTF_8))
  }

  @Test
  fun rejectsTamperedCiphertext() {
    val bad = body.copyOf().also { it[it.size - 1] = (it[it.size - 1].toInt() xor 1).toByte() }
    assertThrows(Exception::class.java) { WebPushCrypto.decrypt(bad, uaPrivate, uaPublic, auth) }
  }

  @Test
  fun newKeyPairIsUncompressedP256() {
    val (pub, priv) = WebPushCrypto.newKeyPair()
    assertEquals(65, pub.size)
    assertEquals(4, pub[0].toInt())
    assertEquals(32, priv.size)
  }
}
