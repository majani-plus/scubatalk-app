import { useEffect, useState } from 'react';
import { db } from '@/sdk/client';

/** Long enough for ScubaBoard's wait between messages (30 seconds) and then the send itself. */
export const SEND_TIMEOUT = 60_000;

/**
 * Seconds left of ScubaBoard's wait between messages, counting down. The SDK waits and then sends by itself; this
 * tells the member. `operation`: the SDK call to watch, such as `messages.reply`.
 */
export function useSendWait(operation: string) {
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  useEffect(
    () =>
      db.on('retry', (e) => {
        if (e.code === 'RATE_LIMITED' && e.operation === operation) setWait(Math.ceil(e.delayMs / 1000));
      }),
    [operation],
  );
  return [wait, setWait] as const;
}
