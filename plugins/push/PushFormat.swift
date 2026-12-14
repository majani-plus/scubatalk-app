import Foundation

/// Turns XenForo's push text into a notification that reads well. Pure, so it tests without a device:
/// plugins/push/test-format.sh runs it (and the Kotlin twin, PushFormat.kt) over format-cases.json.
///
/// ScubaBoard's push carries only `title` ("New alert at ScubaBoard"), `body` (the alert sentence) and `url`
/// (post-scoped, so it can't group by thread); no alert type. So we read the sentence: the thread (or
/// resource, conversation) becomes the title, the action the body, and the thread groups the notifications.
/// Anything unrecognised keeps XenForo's sentence under a neutral title. Keep in step with PushFormat.kt.
struct PushText: Equatable {
  let title: String
  let body: String
  /// iOS threadIdentifier / Android group; nil leaves the system's default grouping.
  let group: String?
}

enum PushFormat {
  /// " <anchor> " between actor and target, and what the body says.
  private static let rules: [(anchor: String, action: String)] = [
    ("replied to the thread", "replied"),
    ("replied to the conversation", "replied"),
    ("replied to the direct message", "replied"),
    ("quoted your post in the thread", "quoted your post"),
    ("quoted your message in the conversation", "quoted your message"),
    ("quoted your message in the direct message", "quoted your message"),
    ("mentioned you in a post in the thread", "mentioned you"),
    ("reacted to your post in the thread", "reacted to your post"),
    ("reacted to your message in the conversation", "reacted to your message"),
    ("reacted to your message in the direct message", "reacted to your message"),
    ("updated the resource", "posted an update"),
    ("rated your resource", "rated your resource"),
  ]
  private static let more = " There may be more posts after this."

  static func format(title rawTitle: String, body rawBody: String) -> PushText {
    var sentence = clean(rawBody)
    if sentence.hasSuffix(more) { sentence = String(sentence.dropLast(more.count)) }
    let text = sentence.hasSuffix(".") ? String(sentence.dropLast()) : sentence

    let following = " is now following you"
    if text.hasSuffix(following), text.count > following.count {
      return PushText(title: "New follower", body: text + ".", group: "follow")
    }
    // The earliest anchor: usernames can contain spaces but not these phrases; thread titles can contain anything.
    let hits = rules.compactMap { rule in text.range(of: " \(rule.anchor) ").map { (rule, $0) } }
    if let (rule, r) = hits.min(by: { $0.1.lowerBound < $1.1.lowerBound }) {
      let actor = String(text[..<r.lowerBound])
      var target = String(text[r.upperBound...])
      var action = rule.action
      // "… in the thread Diving with sharks with Like": the reaction follows the last " with ".
      if rule.anchor.hasPrefix("reacted"), let w = target.range(of: " with ", options: .backwards) {
        action += " with " + target[w.upperBound...]
        target = String(target[..<w.lowerBound])
      }
      if !actor.isEmpty, !target.isEmpty {
        return PushText(title: target, body: "\(actor) \(action).", group: target)
      }
    }
    return PushText(title: neutralTitle(clean(rawTitle)), body: sentence, group: nil)
  }

  /// "New alert at ScubaBoard" says nothing the app icon doesn't; other titles ("New direct message at …")
  /// lose the site name.
  private static func neutralTitle(_ title: String) -> String {
    guard title.hasPrefix("New "), let at = title.range(of: " at ", options: .backwards) else {
      return title.isEmpty ? "ScubaBoard" : title
    }
    let short = String(title[..<at.lowerBound])
    return short == "New alert" ? "ScubaBoard" : short
  }

  /// No-break spaces (thread prefixes) and runs of whitespace become single spaces; the few HTML entities a
  /// title can carry are decoded in case XenForo leaves them in (&amp; last, so "&amp;quot;" stays literal).
  private static func clean(_ s: String) -> String {
    var t = s
    for (entity, char) in entities { t = t.replacingOccurrences(of: entity, with: char) }
    return t.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
  }
  private static let entities = [
    ("&nbsp;", " "), ("&quot;", "\""), ("&#039;", "'"), ("&#39;", "'"), ("&lt;", "<"), ("&gt;", ">"), ("&amp;", "&"),
  ]
}
