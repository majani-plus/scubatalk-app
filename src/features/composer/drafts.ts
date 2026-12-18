import { useEffect, useRef, useState } from 'react';
import type { ReplyForm } from 'scubatalk-sdk';
import { htmlToMarkdown } from '@/features/settings/account/markdown';
import { db } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { messageHtml } from './markdown';

const SAVE_AFTER_MS = 5000;

/**
 * Mirrors a reply draft to ScubaBoard (shows up in the site's reply box on any device). Saves 5 s after
 * typing stops, clears the site draft when the text is emptied, and flushes a pending save when the
 * composer closes. Off unless `on` (reply mode, logged in). Errors are ignored: the device draft is the
 * source of truth.
 *
 * Opening with no local draft loads the site's draft once, if the reply form has one, as Markdown
 * (formatting with no Markdown form is dropped, as in edit mode).
 */
export function useSiteDraft({
  on,
  busy,
  threadId,
  body,
  setBody,
  localEmpty,
  form,
}: {
  on: boolean;
  /** A send is in flight: hold saves so none lands after the post. */
  busy: boolean;
  threadId: number;
  body: string;
  setBody: (text: string) => void;
  /** The device had no draft when the composer opened. */
  localEmpty: boolean;
  form: ReplyForm | undefined;
}) {
  // Load the site draft once, during render (adjusting state, not an effect), and only into an empty box.
  // `siteText`: what came from the site ('' for none), undefined until the form is in.
  const [siteText, setSiteText] = useState<string>();
  if (on && siteText === undefined && form) {
    const text =
      localEmpty && !body && form.messageHtml
        ? htmlToMarkdown(form.messageHtml, { siteQuotes: messageHtml }).md.trim()
        : '';
    setSiteText(text);
    if (text) setBody(text);
  }

  const lastSaved = useRef(body);
  const pending = useRef<string | null>(null);
  const stopped = useRef(false);

  // The loaded site draft is what the site has: don't save it straight back, and clear it if emptied.
  useEffect(() => {
    if (siteText) lastSaved.current = siteText;
  }, [siteText]);

  useEffect(() => {
    pending.current = null;
    if (!on || busy || stopped.current || body === lastSaved.current) return;
    pending.current = body;
    const timer = setTimeout(() => {
      if (stopped.current) return;
      pending.current = null;
      lastSaved.current = body;
      push(threadId, body);
    }, SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [on, busy, threadId, body]);

  // Closing the composer with a save still waiting sends it now.
  useEffect(
    () => () => {
      if (!stopped.current && pending.current !== null) push(threadId, pending.current);
    },
    [threadId],
  );

  return {
    /** After a successful send: no more saves, and the site draft is cleared. */
    sent() {
      stopped.current = true;
      pending.current = null;
      if (!on) return;
      void db.threads.clearDraft(threadId, { priority: 'low' }).catch(() => {});
      queryClient.removeQueries({ queryKey: ['replyForm', 'reply', threadId] });
    },
  };
}

function push(threadId: number, body: string) {
  const html = body.trim() ? messageHtml(body) : '';
  void (
    html
      ? db.threads.saveDraft(threadId, html, { priority: 'low' })
      : db.threads.clearDraft(threadId, { priority: 'low' })
  )
    .then(() =>
      // Keep the cached reply form (and its attachment hash) but with the draft the site now has.
      queryClient.setQueryData<ReplyForm>(['replyForm', 'reply', threadId], (f) => f && { ...f, messageHtml: html }),
    )
    .catch(() => {});
}
