import ExpoModulesCore

public class WebPushModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WebPush")

    AsyncFunction("generateKeys") { () -> [String: String] in
      let keys = try WebPushCrypto.generate()
      return ["p256dh": base64url(keys.p256dh), "auth": base64url(keys.auth)]
    }

    AsyncFunction("deleteKeys") {
      WebPushCrypto.delete()
    }

    /// Standard base64 aes128gcm body in, plaintext (XenForo's JSON) out.
    AsyncFunction("decrypt") { (body: String) -> String in
      guard let data = Data(base64Encoded: body) else { throw WebPushCrypto.Failure.badHeader }
      return String(decoding: try WebPushCrypto.decrypt(data), as: UTF8.self)
    }
  }
}

private func base64url(_ d: Data) -> String {
  d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
    .replacingOccurrences(of: "=", with: "")
}
