import ExpoModulesCore
import WebKit

public class SiteCookiesModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SiteCookies")

    AsyncFunction("clear") { (hosts: [String], promise: Promise) in
      let matches: (String) -> Bool = { domain in
        let d = domain.hasPrefix(".") ? String(domain.dropFirst()) : domain
        return hosts.contains { h in d == h || d == "www." + h || h == "www." + d || d.hasSuffix("." + h) }
      }
      let storage = HTTPCookieStorage.shared
      for cookie in storage.cookies ?? [] where matches(cookie.domain) {
        storage.deleteCookie(cookie)
      }
      DispatchQueue.main.async {
        let store = WKWebsiteDataStore.default().httpCookieStore
        store.getAllCookies { cookies in
          let group = DispatchGroup()
          for cookie in cookies where matches(cookie.domain) {
            group.enter()
            store.delete(cookie) { group.leave() }
          }
          group.notify(queue: .main) { promise.resolve(nil) }
        }
      }
    }

    AsyncFunction("names") { (url: String) -> [String] in
      guard let u = URL(string: url) else { return [] }
      return (HTTPCookieStorage.shared.cookies(for: u) ?? []).map { $0.name }
    }
  }
}
