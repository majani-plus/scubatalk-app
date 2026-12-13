// RFC 8291 Appendix A test vector. Outside the pod; run on the host (no simulator):
//   swiftc -O modules/web-push/ios/WebPushCrypto.swift modules/web-push/test/main.swift -o /tmp/wp && /tmp/wp
import CryptoKit
import Foundation

func b64url(_ s: String) -> Data {
  var t = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
  while t.count % 4 != 0 { t += "=" }
  return Data(base64Encoded: t)!
}

let uaPrivate = try P256.KeyAgreement.PrivateKey(
  rawRepresentation: b64url("q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94"))
precondition(
  uaPrivate.publicKey.x963Representation
    == b64url("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"))
let body = b64url(
  "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
)
let plain = try WebPushCrypto.decrypt(body, privateKey: uaPrivate, auth: b64url("BTBZMqHH6r4Tts7J_aSIgg"))
precondition(String(decoding: plain, as: UTF8.self) == "When I grow up, I want to be a watermelon")

var tampered = body
tampered[tampered.count - 1] ^= 1
precondition((try? WebPushCrypto.decrypt(tampered, privateKey: uaPrivate, auth: b64url("BTBZMqHH6r4Tts7J_aSIgg"))) == nil)
print("WebPushCrypto: RFC 8291 vector OK")
