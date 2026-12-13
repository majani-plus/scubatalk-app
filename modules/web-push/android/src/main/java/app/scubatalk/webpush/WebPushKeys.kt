package app.scubatalk.webpush

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Device Web Push keys. Android Keystore can't do ECDH below API 31, so the P-256 key is a software
 * key, wrapped with a non-exportable Keystore AES-GCM key and kept in private SharedPreferences.
 * Blob: auth(16) | public point(65) | private scalar(32). Used by the module and by the app's
 * FirebaseMessagingService (same process, same Keystore).
 */
object WebPushKeys {
  private const val ALIAS = "scubatalk.webpush"
  private const val PREFS = "scubatalk.webpush"
  private const val FIELD = "keys"

  /** New keys, replacing old ones. Returns (p256dh, auth). */
  fun generate(context: Context): Pair<ByteArray, ByteArray> {
    delete(context)
    val (pub, priv) = WebPushCrypto.newKeyPair()
    val auth = ByteArray(16).also { SecureRandom().nextBytes(it) }
    val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, wrapKey()) }
    val sealed = cipher.iv + cipher.doFinal(auth + pub + priv)
    prefs(context).edit().putString(FIELD, Base64.encodeToString(sealed, Base64.NO_WRAP)).commit()
    return pub to auth
  }

  fun delete(context: Context) {
    prefs(context).edit().remove(FIELD).commit()
    KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(ALIAS)
  }

  fun hasKeys(context: Context) = runCatching { load(context) != null }.getOrDefault(false)

  /** Decrypts a raw aes128gcm body with the stored keys. Throws when there are none. */
  fun decrypt(context: Context, body: ByteArray): ByteArray {
    val blob = load(context) ?: error("no keys")
    return WebPushCrypto.decrypt(body, blob.copyOfRange(81, 113), blob.copyOfRange(16, 81), blob.copyOfRange(0, 16))
  }

  private fun load(context: Context): ByteArray? {
    val sealed = prefs(context).getString(FIELD, null)?.let { Base64.decode(it, Base64.NO_WRAP) } ?: return null
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    // After a backup restore the blob comes back but the Keystore key doesn't: treat as no keys.
    val key = store.getKey(ALIAS, null) as? SecretKey ?: return null
    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, sealed, 0, 12))
    return cipher.doFinal(sealed, 12, sealed.size - 12).takeIf { it.size == 113 }
  }

  private fun wrapKey(): SecretKey {
    val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
    val spec =
      KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
        .setKeySize(256)
        .build()
    return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
      init(spec)
      generateKey()
    }
  }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
}
