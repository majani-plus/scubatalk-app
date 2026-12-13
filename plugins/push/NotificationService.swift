import UserNotifications

/// Runs for every alert push with `mutable-content: 1`. The relay sends placeholder text plus `wp`,
/// ScubaBoard's still-encrypted Web Push body; decrypt it with the device key (WebPushCrypto.swift,
/// copied from modules/web-push) and show XenForo's real title and body. Any failure keeps the placeholder.
class NotificationService: UNNotificationServiceExtension {
  private var handler: ((UNNotificationContent) -> Void)?
  private var content: UNMutableNotificationContent?

  override func didReceive(
    _ request: UNNotificationRequest, withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    handler = contentHandler
    let content = (request.content.mutableCopy() as? UNMutableNotificationContent) ?? UNMutableNotificationContent()
    self.content = content

    let info = request.content.userInfo
    if let wp = info["wp"] as? String, let body = Data(base64Encoded: wp) {
      apply(body)
      contentHandler(content)
    } else if let blob = info["blob"] as? String, let url = URL(string: blob), url.scheme == "https",
      let relay = Bundle.main.object(forInfoDictionaryKey: "PushRelayHost") as? String, !relay.isEmpty,
      url.host == relay
    {
      // Too large to inline (ScubaBoard pads pushes to ~3 KB): the relay keeps the same encrypted bytes
      // for one fetch, on its own host only, without redirects, at most 8 KB. Any failure keeps the placeholder.
      var req = URLRequest(url: url)
      req.timeoutInterval = 10
      let session = URLSession(configuration: .ephemeral, delegate: NoRedirects(), delegateQueue: nil)
      session.dataTask(with: req) { [weak self] data, response, _ in
        if let data, data.count <= 8192, (response as? HTTPURLResponse)?.statusCode == 200 { self?.apply(data) }
        if let self, let content = self.content { self.handler?(content) }
        self?.handler = nil
      }.resume()
      session.finishTasksAndInvalidate()
    } else {
      contentHandler(content)
    }
  }

  /// Decrypt ScubaBoard's Web Push body and put XenForo's real title, body and link on the notification.
  private func apply(_ body: Data) {
    guard let content, let plain = try? WebPushCrypto.decrypt(body),
      let json = (try? JSONSerialization.jsonObject(with: plain)) as? [String: Any]
    else { return }
    if let title = json["title"] as? String, !title.isEmpty { content.title = title }
    if let text = (json["body"] as? String) ?? (json["message"] as? String), !text.isEmpty { content.body = text }
    var info = content.userInfo
    info.removeValue(forKey: "wp")
    info.removeValue(forKey: "blob")
    if let url = json["url"] as? String { info["url"] = url }
    content.userInfo = info
  }

  /// Out of time: deliver whatever we have (the placeholder, at worst).
  override func serviceExtensionTimeWillExpire() {
    if let handler, let content { handler(content) }
    handler = nil
  }
}

/// Oversized pushes are fetched from the relay URL exactly; never follow a redirect elsewhere.
private final class NoRedirects: NSObject, URLSessionTaskDelegate {
  func urlSession(
    _ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void
  ) {
    completionHandler(nil)
  }
}
