package app.scubatalk.push

/**
 * Turns XenForo's push text into a notification that reads well. Pure, so it tests without a device:
 * plugins/push/test-format.sh runs it (and the Swift twin, PushFormat.swift) over format-cases.json.
 *
 * ScubaBoard's push carries only `title` ("New alert at ScubaBoard"), `body` (the alert sentence) and `url`
 * (post-scoped, so it can't group by thread); no alert type. So we read the sentence: the thread (or
 * resource, conversation) becomes the title, the action the body, and the thread groups the notifications.
 * Anything unrecognised keeps XenForo's sentence under a neutral title. Keep in step with PushFormat.swift.
 */
data class PushText(val title: String, val body: String, val group: String?)

object PushFormat {
  /** " <anchor> " between actor and target, and what the body says. */
  private val rules =
    listOf(
      "replied to the thread" to "replied",
      "replied to the conversation" to "replied",
      "replied to the direct message" to "replied",
      "quoted your post in the thread" to "quoted your post",
      "quoted your message in the conversation" to "quoted your message",
      "quoted your message in the direct message" to "quoted your message",
      "mentioned you in a post in the thread" to "mentioned you",
      "reacted to your post in the thread" to "reacted to your post",
      "reacted to your message in the conversation" to "reacted to your message",
      "reacted to your message in the direct message" to "reacted to your message",
      "updated the resource" to "posted an update",
      "rated your resource" to "rated your resource",
    )
  private const val MORE = " There may be more posts after this."
  private const val FOLLOWING = " is now following you"

  fun format(rawTitle: String, rawBody: String): PushText {
    val sentence = clean(rawBody).removeSuffix(MORE)
    val text = sentence.removeSuffix(".")

    if (text.endsWith(FOLLOWING) && text.length > FOLLOWING.length) {
      return PushText("New follower", "$text.", "follow")
    }
    // The earliest anchor: usernames can contain spaces but not these phrases; thread titles can contain anything.
    val hit =
      rules
        .map { (anchor, phrase) -> Triple(text.indexOf(" $anchor "), anchor, phrase) }
        .filter { it.first >= 0 }
        .minByOrNull { it.first }
    if (hit != null) {
      val (at, anchor, phrase) = hit
      val actor = text.substring(0, at)
      var target = text.substring(at + anchor.length + 2)
      var action = phrase
      // "… in the thread Diving with sharks with Like": the reaction follows the last " with ".
      val w = if (anchor.startsWith("reacted")) target.lastIndexOf(" with ") else -1
      if (w >= 0) {
        action += " with " + target.substring(w + 6)
        target = target.substring(0, w)
      }
      if (actor.isNotEmpty() && target.isNotEmpty()) return PushText(target, "$actor $action.", target)
    }
    return PushText(neutralTitle(clean(rawTitle)), sentence, null)
  }

  /** "New alert at ScubaBoard" says nothing the app icon doesn't; other titles ("New direct message at …") lose the site name. */
  private fun neutralTitle(title: String): String {
    val at = title.lastIndexOf(" at ")
    if (!title.startsWith("New ") || at < 0) return title.ifEmpty { "ScubaBoard" }
    val short = title.substring(0, at)
    return if (short == "New alert") "ScubaBoard" else short
  }

  /**
   * No-break spaces (thread prefixes) and runs of whitespace become single spaces; the few HTML entities a
   * title can carry are decoded in case XenForo leaves them in (&amp; last, so "&amp;quot;" stays literal).
   */
  private fun clean(s: String) =
    ENTITIES.fold(s) { t, (entity, char) -> t.replace(entity, char) }
      .split(' ', '\t', '\n', '\r', '\u00A0')
      .filter { it.isNotEmpty() }
      .joinToString(" ")

  private val ENTITIES =
    listOf("&nbsp;" to " ", "&quot;" to "\"", "&#039;" to "'", "&#39;" to "'", "&lt;" to "<", "&gt;" to ">", "&amp;" to "&")
}
