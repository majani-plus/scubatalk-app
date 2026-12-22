import ExpoModulesCore
import Network

public class ScubaTalkNetworkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScubaTalkNetwork")

    Function("setPreferIpv4") { (on: Bool) in
      ConnectProxy.shared.preferIpv4 = on
    }

    /// Each of the host's addresses on its own: TCP connect, then a separate TLS handshake (SNI = host).
    AsyncFunction("connectionTest") { (host: String, promise: Promise) in
      DispatchQueue.global().async {
        let addresses = resolve(host, AF_UNSPEC)
        let queue = DispatchQueue(label: "app.scubatalk.network.test")
        var attempts: [[String: Any]] = []
        for address in addresses {
          let tcp = timedConnect(address, host: host, tls: false, queue: queue)
          var a: [String: Any] = [
            "family": address.contains(":") ? "IPv6" : "IPv4", "address": address,
            "tcp": tcp.error == nil, "tcpMs": tcp.ms, "tls": false, "ms": tcp.ms,
          ]
          if let e = tcp.error {
            a["error"] = e
          } else {
            let tls = timedConnect(address, host: host, tls: true, queue: queue)
            a["tls"] = tls.error == nil
            a["ms"] = tls.ms
            if let e = tls.error { a["error"] = e }
          }
          attempts.append(a)
        }
        promise.resolve(attempts)
      }
    }
  }
}

private let testTimeout: TimeInterval = 8

/// Blocks until the connection is ready, fails, or times out. Milliseconds from start.
private func timedConnect(_ address: String, host: String, tls: Bool, queue: DispatchQueue) -> (ms: Int, error: String?) {
  let tcp = NWProtocolTCP.Options()
  tcp.connectionTimeout = Int(testTimeout)
  var tlsOptions: NWProtocolTLS.Options?
  if tls {
    let o = NWProtocolTLS.Options()
    sec_protocol_options_set_tls_server_name(o.securityProtocolOptions, host)
    tlsOptions = o
  }
  let c = NWConnection(host: NWEndpoint.Host(address), port: 443, using: NWParameters(tls: tlsOptions, tcp: tcp))
  let done = DispatchSemaphore(value: 0)
  var error: String?
  c.stateUpdateHandler = { state in
    switch state {
    case .ready: done.signal()
    case .failed(let e), .waiting(let e):
      if case .posix(let code) = e { error = String(cString: strerror(code.rawValue)) } else { error = "\(e)" }
      done.signal()
    default: break
    }
  }
  let start = Date()
  c.start(queue: queue)
  let timedOut = done.wait(timeout: .now() + testTimeout) == .timedOut
  let ms = Int(Date().timeIntervalSince(start) * 1000)
  c.cancel()
  return (ms, timedOut ? "timed out" : queue.sync { error })
}
