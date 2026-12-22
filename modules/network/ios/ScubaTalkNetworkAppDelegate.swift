import Expo
import ExpoModulesCore
import Network
import React
import SDWebImage
import WebKit

/**
 ScubaBoard's IPv6 address stopped answering in December 2026, and on some networks (AT&T mobile data) the
 IPv6 handshake completes and then stalls, so Happy Eyeballs never falls back to IPv4. On iOS 17 and later
 every connection the app makes to scubaboard.com and its subdomains goes through ConnectProxy on 127.0.0.1,
 which tries IPv4 first while "Prefer IPv4" is on, or lets the system choose when it is off:
   - expo/fetch (all SDK requests) and React Native's networking: their URLSession configuration;
   - the web view sheet: WKWebsiteDataStore.default(), which react-native-webview uses;
   - expo-image: SDWebImage's shared downloader.
 The proxy only applies to those hosts (matchDomains is a suffix match), and allowFailover lets a connection
 go direct if the proxy isn't listening. iOS 16 is left alone.

 To remove the workaround: delete modules/network (and the calls in src/lib/network.ts).
 */
public class ScubaTalkNetworkAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    guard #available(iOS 17, *), let port = ConnectProxy.shared.start() else { return true }
    netLog("proxy on 127.0.0.1:\(port)")
    var proxy = ProxyConfiguration(httpCONNECTProxy: .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: port)!))
    proxy.matchDomains = ["scubaboard.com"]
    proxy.allowFailover = true

    // Both defaults below copied from expo/fetch and RCTHTTPRequestHandler, plus the proxy.
    let provider: URLSessionConfigurationProvider = {
      let c = URLSessionConfiguration.default
      c.httpShouldSetCookies = true
      c.httpCookieAcceptPolicy = .always
      c.httpCookieStorage = HTTPCookieStorage.shared
      if let wifiOnly = Bundle.main.infoDictionary?["ReactNetworkForceWifiOnly"] as? Bool { c.allowsCellularAccess = !wifiOnly }
      c.proxyConfigurations = [proxy]
      // Dev builds: expo-dev-launcher's network inspector adds a URLProtocol that re-sends each request through
      // its own session, without the proxy. Dropped so dev builds connect like release builds (no inspector).
      c.protocolClasses = c.protocolClasses?.filter { $0 != ExpoRequestInterceptorProtocol.self }
      return c
    }
    ExpoFetchCustomExtension.setCustomURLSessionConfigurationProvider(provider)
    RCTSetCustomNSURLSessionConfigurationProvider(provider)
    WKWebsiteDataStore.default().proxyConfigurations = [proxy]
    // Read by SDWebImageDownloader.shared when it's created (expo-image's module, after launch).
    let images = SDWebImageDownloaderConfig.default
    let imageSession = (images.sessionConfiguration?.copy() as? URLSessionConfiguration) ?? .default
    imageSession.proxyConfigurations = [proxy]
    images.sessionConfiguration = imageSession

    NotificationCenter.default.addObserver(
      forName: UIApplication.willEnterForegroundNotification, object: nil, queue: nil
    ) { _ in ConnectProxy.shared.ensureRunning() }
    return true
  }
}
