import CryptoKit
import Foundation
import Security

/// Web Push keys and RFC 8291 (aes128gcm) decryption.
///
/// Shared by the app's WebPush module and the Notification Service Extension: `plugins/with-push.js`
/// copies this file into the extension target, which has no pods. Keep it to Foundation, CryptoKit
/// and Security.
enum WebPushCrypto {
  enum Failure: Error { case badHeader, badPadding, noKeys, keychain(OSStatus) }

  // MARK: Decryption

  /// Decrypts one aes128gcm Web Push body:
  /// salt(16) | rs(4) | idlen(1) | keyid(idlen = sender public key) | ciphertext+tag.
  static func decrypt(_ body: Data, privateKey: P256.KeyAgreement.PrivateKey, auth: Data) throws -> Data {
    let b = [UInt8](body)
    guard b.count > 21 else { throw Failure.badHeader }
    let rs = b[16..<20].reduce(0) { $0 << 8 | Int($1) }
    let idlen = Int(b[20])
    let start = 21 + idlen
    // ponytail: single record only. Pushes are capped at 4 KB and ScubaBoard uses rs = 4096.
    guard b.count >= start + 17, b.count - start <= rs else { throw Failure.badHeader }
    let salt = Data(b[0..<16])
    let senderKey = Data(b[21..<start])
    let ciphertext = Data(b[start...])

    let sender = try P256.KeyAgreement.PublicKey(x963Representation: senderKey)
    let shared = try privateKey.sharedSecretFromKeyAgreement(with: sender)
    let ourKey = privateKey.publicKey.x963Representation
    // IKM = HKDF(salt: auth, ikm: ECDH secret, info: "WebPush: info\0" | ua_public | as_public, 32)
    let ikm = shared.hkdfDerivedSymmetricKey(
      using: SHA256.self, salt: auth, sharedInfo: Data("WebPush: info\0".utf8) + ourKey + senderKey,
      outputByteCount: 32)
    let cek = HKDF<SHA256>.deriveKey(
      inputKeyMaterial: ikm, salt: salt, info: Data("Content-Encoding: aes128gcm\0".utf8), outputByteCount: 16)
    let nonce = HKDF<SHA256>.deriveKey(
      inputKeyMaterial: ikm, salt: salt, info: Data("Content-Encoding: nonce\0".utf8), outputByteCount: 12
    ).withUnsafeBytes { Data($0) }

    let box = try AES.GCM.SealedBox(
      nonce: AES.GCM.Nonce(data: nonce), ciphertext: ciphertext.dropLast(16), tag: ciphertext.suffix(16))
    let padded = try AES.GCM.open(box, using: cek)
    // Last record: content | 0x02 | zero padding.
    guard let end = padded.lastIndex(where: { $0 != 0 }), padded[end] == 2 else { throw Failure.badPadding }
    return padded[padded.startIndex..<end]
  }

  /// Decrypts with the keys stored by `generate()`.
  static func decrypt(_ body: Data) throws -> Data {
    guard let (key, auth) = load() else { throw Failure.noKeys }
    return try decrypt(body, privateKey: key, auth: auth)
  }

  // MARK: Keys (Keychain)

  /// One Keychain item: 32-byte raw private key followed by the 16-byte auth secret. When the push
  /// plugin is on, `WebPushAppGroup` (Info.plist of both the app and the extension) names the App
  /// Group used as the access group, so the extension can read it. Without it, the app's default group.
  private static func query() -> [String: Any] {
    var q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "app.scubatalk.webpush",
      kSecAttrAccount as String: "keys",
    ]
    if let group = Bundle.main.object(forInfoDictionaryKey: "WebPushAppGroup") as? String, !group.isEmpty {
      q[kSecAttrAccessGroup as String] = group
    }
    return q
  }

  /// New key pair and auth secret, replacing any old ones. Returns the uncompressed public point (65 bytes) and auth.
  static func generate() throws -> (p256dh: Data, auth: Data) {
    let key = P256.KeyAgreement.PrivateKey()
    var auth = Data(count: 16)
    let rng = auth.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, 16, $0.baseAddress!) }
    guard rng == errSecSuccess else { throw Failure.keychain(rng) }
    delete()
    var q = query()
    q[kSecValueData as String] = key.rawRepresentation + auth
    // The extension runs while the phone is locked; "after first unlock" lets it read the key then.
    q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    let status = SecItemAdd(q as CFDictionary, nil)
    guard status == errSecSuccess else { throw Failure.keychain(status) }
    return (key.publicKey.x963Representation, auth)
  }

  static func load() -> (P256.KeyAgreement.PrivateKey, Data)? {
    var q = query()
    q[kSecReturnData as String] = true
    q[kSecMatchLimit as String] = kSecMatchLimitOne
    var out: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data, data.count == 48,
      let key = try? P256.KeyAgreement.PrivateKey(rawRepresentation: data.prefix(32))
    else { return nil }
    return (key, data.suffix(16))
  }

  static func delete() {
    SecItemDelete(query() as CFDictionary)
  }
}
