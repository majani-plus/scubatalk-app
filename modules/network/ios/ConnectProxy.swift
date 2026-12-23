import Foundation
import Network

/// `CONNECT` proxy on 127.0.0.1 for scubaboard.com only (see ScubaTalkNetworkAppDelegate). Other apps on the device can
/// reach a loopback port too, so it tunnels nothing but `scubaboard.com:443` and its subdomains: never an
/// open relay. It doesn't look inside the tunnel (TLS runs end to end between the app and the site).
final class ConnectProxy {
  static let shared = ConnectProxy()

  /// Read on `queue` for every new tunnel, so a change applies to the next connection.
  var preferIpv4: Bool {
    get { queue.sync { _preferIpv4 } }
    set { queue.async { self._preferIpv4 = newValue } }
  }
  private var _preferIpv4 = false // matches PREFER_IPV4_DEFAULT until JS calls setPreferIpv4 at start

  private(set) var port: UInt16 = 0
  private let queue = DispatchQueue(label: "app.scubatalk.network.proxy")
  private var listener: NWListener?

  /// Starts listening and waits (briefly) for the port: the URLSession configurations need it up front.
  func start() -> UInt16? {
    let ready = DispatchSemaphore(value: 0)
    queue.sync { listen(on: .any) { ready.signal() } }
    _ = ready.wait(timeout: .now() + 1)
    return queue.sync { port == 0 ? nil : port }
  }

  /// iOS may reclaim a suspended app's listening socket. Reopen it on the same port, which the session
  /// configurations already point at (they fail over to a direct connection meanwhile).
  func ensureRunning() {
    queue.async {
      guard self.port != 0, self.listener?.state != .ready else { return }
      self.listener?.cancel()
      self.listen(on: NWEndpoint.Port(rawValue: self.port) ?? .any) {}
    }
  }

  private func listen(on port: NWEndpoint.Port, ready: @escaping () -> Void) {
    let params = NWParameters.tcp
    params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: port)
    params.allowLocalEndpointReuse = true
    guard let l = try? NWListener(using: params) else { return ready() }
    l.newConnectionHandler = { [weak self] c in self?.accept(c) }
    l.stateUpdateHandler = { [weak self, weak l] state in
      switch state {
      case .ready:
        self?.port = l?.port?.rawValue ?? 0
        ready()
      case .failed:
        l?.cancel()
        ready()
      default: break
      }
    }
    listener = l
    l.start(queue: queue)
  }

  // MARK: One tunnel

  private func accept(_ client: NWConnection) {
    client.start(queue: queue)
    let head = Flag()
    readHead(client, Data(), head)
    // A client that never finishes its request line is dropped.
    queue.asyncAfter(deadline: .now() + 10) { if !head.on { client.cancel() } }
  }

  private func readHead(_ client: NWConnection, _ buffer: Data, _ head: Flag) {
    client.receive(minimumIncompleteLength: 1, maximumLength: 8192) { [weak self] data, _, done, error in
      guard let self else { return client.cancel() }
      var buf = buffer
      if let data { buf.append(data) }
      if let end = buf.range(of: Data("\r\n\r\n".utf8)) {
        head.on = true
        let line = String(decoding: buf[..<end.lowerBound], as: UTF8.self)
        guard let host = connectHost(line) else { return self.reply(client, "403 Forbidden", close: true) }
        self.open(host, client: client, rest: buf[end.upperBound...])
      } else if done || error != nil || buf.count > 8192 {
        client.cancel()
      } else {
        self.readHead(client, buf, head)
      }
    }
  }

  private func open(_ host: String, client: NWConnection, rest: Data) {
    let started = Date()
    let attempt: ([NWEndpoint.Host]) -> Void = { hosts in
      self.connect(hosts, port: 443) { upstream, address in
        guard let upstream else {
          netLog("CONNECT \(host): no address answered")
          return self.reply(client, "502 Bad Gateway", close: true)
        }
        netLog("CONNECT \(host) -> \(address) in \(Int(Date().timeIntervalSince(started) * 1000)) ms")
        self.reply(client, "200 Connection Established", close: false)
        if !rest.isEmpty { upstream.send(content: rest, completion: .idempotent) }
        Tunnel(client, upstream).run()
      }
    }
    if _preferIpv4 {
      // IPv4 literals first: on an IPv6-only network (NAT64, as in App Review) the system synthesises an
      // IPv6 address for them. Then the IPv6 addresses.
      DispatchQueue.global().async {
        let hosts = (resolve(host, AF_INET) + resolve(host, AF_INET6)).map { NWEndpoint.Host($0) }
        self.queue.async { attempt(hosts) }
      }
    } else {
      attempt([NWEndpoint.Host(host)]) // system order (Happy Eyeballs)
    }
  }

  /// Tries each host in turn, giving each [CONNECT_TIMEOUT] seconds.
  private func connect(_ hosts: [NWEndpoint.Host], port: UInt16, done: @escaping (NWConnection?, String) -> Void) {
    guard let host = hosts.first else { return done(nil, "") }
    let tcp = NWProtocolTCP.Options()
    tcp.connectionTimeout = Int(connectTimeout)
    let c = NWConnection(host: host, port: NWEndpoint.Port(rawValue: port)!, using: NWParameters(tls: nil, tcp: tcp))
    var finished = false
    let next = { (ok: Bool) in
      guard !finished else { return }
      finished = true
      if ok { return done(c, "\(host)") }
      netLog("connect \(host) failed")
      c.cancel()
      self.connect(Array(hosts.dropFirst()), port: port, done: done)
    }
    c.stateUpdateHandler = { state in
      switch state {
      case .ready: next(true)
      case .failed, .waiting: next(false)
      default: break
      }
    }
    c.start(queue: queue)
    queue.asyncAfter(deadline: .now() + connectTimeout) { next(false) }
  }

  private func reply(_ client: NWConnection, _ status: String, close: Bool) {
    let text = "HTTP/1.1 \(status)\r\n" + (close ? "Content-Length: 0\r\nConnection: close\r\n" : "") + "\r\n"
    client.send(content: Data(text.utf8), completion: .contentProcessed { _ in if close { client.cancel() } })
  }
}

let connectTimeout: TimeInterval = 7

/// The host of `CONNECT <host>:443 HTTP/1.x` when it is scubaboard.com or a subdomain, else nil.
func connectHost(_ head: String) -> String? {
  // Not `prefix { $0 != "\r" }`: Swift reads "\r\n" as one Character.
  let line = head.components(separatedBy: "\r\n")[0]
  let parts = line.split(separator: " ")
  guard parts.count == 3, parts[0] == "CONNECT", parts[2].hasPrefix("HTTP/1.") else { return nil }
  let target = parts[1].lowercased()
  guard target.hasSuffix(":443") else { return nil }
  let host = String(target.dropLast(4))
  return isScubaBoard(host) ? host : nil
}

func isScubaBoard(_ host: String) -> Bool {
  host.range(of: #"^([a-z0-9-]+\.)*scubaboard\.com$"#, options: .regularExpression) != nil
}

/// Addresses of one family, as strings, in the order DNS gave them.
func resolve(_ host: String, _ family: Int32) -> [String] {
  var hints = addrinfo()
  hints.ai_family = family
  hints.ai_socktype = SOCK_STREAM
  var res: UnsafeMutablePointer<addrinfo>?
  guard getaddrinfo(host, nil, &hints, &res) == 0 else { return [] }
  defer { freeaddrinfo(res) }
  var out: [String] = []
  var p = res
  while let ai = p?.pointee {
    var buf = [CChar](repeating: 0, count: Int(NI_MAXHOST))
    if getnameinfo(ai.ai_addr, ai.ai_addrlen, &buf, socklen_t(buf.count), nil, 0, NI_NUMERICHOST) == 0 {
      let s = String(cString: buf)
      if !out.contains(s) { out.append(s) }
    }
    p = ai.ai_next
  }
  return out
}

func netLog(_ message: String) {
  #if DEBUG
  NSLog("ScubaTalkNetwork: %@", message)
  #endif
}

private final class Flag { var on = false }

/// Copies bytes both ways until either side closes, then closes both.
private final class Tunnel {
  private let a: NWConnection
  private let b: NWConnection
  init(_ a: NWConnection, _ b: NWConnection) { self.a = a; self.b = b }

  func run() {
    pump(a, b)
    pump(b, a)
  }

  private func pump(_ from: NWConnection, _ to: NWConnection) {
    from.receive(minimumIncompleteLength: 1, maximumLength: 65536) { data, _, done, error in
      let end = done || error != nil
      if let data, !data.isEmpty {
        to.send(content: data, completion: .contentProcessed { e in
          if e != nil || end { self.close() } else { self.pump(from, to) }
        })
      } else if end {
        self.close()
      } else {
        self.pump(from, to)
      }
    }
  }

  private func close() {
    a.cancel()
    b.cancel()
  }
}
