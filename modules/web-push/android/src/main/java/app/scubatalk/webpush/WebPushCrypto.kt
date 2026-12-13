package app.scubatalk.webpush

import java.math.BigInteger
import java.nio.ByteBuffer
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.interfaces.ECPrivateKey
import java.security.interfaces.ECPublicKey
import java.security.spec.ECGenParameterSpec
import java.security.spec.ECParameterSpec
import java.security.spec.ECPoint
import java.security.spec.ECPrivateKeySpec
import java.security.spec.ECPublicKeySpec
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Web Push (RFC 8291, aes128gcm) on plain JVM crypto, so it runs in JVM unit tests and in the app's
 * FirebaseMessagingService alike. Bytes in, bytes out: base64 happens at the edges, because
 * android.util.Base64 doesn't exist on the JVM and java.util.Base64 needs API 26 (minSdk is 24).
 */
object WebPushCrypto {
  /** P-256 parameters. AlgorithmParameters("EC") needs API 26, so take them from a generated key. */
  private val p256: ECParameterSpec by lazy { (newGenerator().generateKeyPair().public as ECPublicKey).params }

  private fun newGenerator() = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }

  /** A new key pair: uncompressed public point (65 bytes) and raw private scalar (32 bytes). */
  fun newKeyPair(): Pair<ByteArray, ByteArray> {
    val kp = newGenerator().generateKeyPair()
    val pub = kp.public as ECPublicKey
    return encodePoint(pub.w) to fixed((kp.private as ECPrivateKey).s)
  }

  /**
   * Decrypts one aes128gcm body: salt(16) | rs(4) | idlen(1) | keyid(idlen = sender public key) |
   * ciphertext+tag. [privateKey] is the 32-byte scalar, [publicKey] our 65-byte point.
   */
  fun decrypt(body: ByteArray, privateKey: ByteArray, publicKey: ByteArray, auth: ByteArray): ByteArray {
    require(body.size > 21) { "short body" }
    val rs = ByteBuffer.wrap(body, 16, 4).int.toLong() and 0xffffffffL
    val idlen = body[20].toInt() and 0xff
    val start = 21 + idlen
    // ponytail: single record only. Pushes are capped at 4 KB and ScubaBoard uses rs = 4096.
    require(body.size >= start + 17 && body.size - start <= rs) { "bad header" }
    val salt = body.copyOfRange(0, 16)
    val senderKey = body.copyOfRange(21, start)

    val keys = KeyFactory.getInstance("EC")
    val ecdh =
      KeyAgreement.getInstance("ECDH").run {
        init(keys.generatePrivate(ECPrivateKeySpec(BigInteger(1, privateKey), p256)))
        doPhase(keys.generatePublic(ECPublicKeySpec(decodePoint(senderKey), p256)), true)
        generateSecret()
      }
    val ikm = hkdf(auth, ecdh, "WebPush: info\u0000".toByteArray() + publicKey + senderKey, 32)
    val cek = hkdf(salt, ikm, "Content-Encoding: aes128gcm\u0000".toByteArray(), 16)
    val nonce = hkdf(salt, ikm, "Content-Encoding: nonce\u0000".toByteArray(), 12)

    val padded =
      Cipher.getInstance("AES/GCM/NoPadding").run {
        init(Cipher.DECRYPT_MODE, SecretKeySpec(cek, "AES"), GCMParameterSpec(128, nonce))
        doFinal(body, start, body.size - start)
      }
    // Last record: content | 0x02 | zero padding.
    val end = padded.indexOfLast { it.toInt() != 0 }
    require(end >= 0 && padded[end].toInt() == 2) { "bad padding" }
    return padded.copyOf(end)
  }

  /** HKDF-SHA256 (RFC 5869); [length] is at most 32, so one expand block. */
  private fun hkdf(salt: ByteArray, ikm: ByteArray, info: ByteArray, length: Int): ByteArray {
    val mac = Mac.getInstance("HmacSHA256")
    mac.init(SecretKeySpec(salt, "HmacSHA256"))
    val prk = mac.doFinal(ikm)
    mac.init(SecretKeySpec(prk, "HmacSHA256"))
    return mac.doFinal(info + 1.toByte()).copyOf(length)
  }

  private fun decodePoint(b: ByteArray): ECPoint {
    require(b.size == 65 && b[0].toInt() == 4) { "bad sender key" }
    return ECPoint(BigInteger(1, b.copyOfRange(1, 33)), BigInteger(1, b.copyOfRange(33, 65)))
  }

  private fun encodePoint(p: ECPoint) = byteArrayOf(4) + fixed(p.affineX) + fixed(p.affineY)

  /** Unsigned big-endian, left-padded to 32 bytes. */
  private fun fixed(n: BigInteger): ByteArray {
    val b = n.toByteArray().let { if (it.size > 32) it.copyOfRange(it.size - 32, it.size) else it }
    return ByteArray(32 - b.size) + b
  }
}
