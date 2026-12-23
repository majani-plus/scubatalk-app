import { useState } from 'react';
import { MessageBar } from '@/features/composer/MessageBar';
import { guardWrite } from '@/sdk/session';
import { sChat as s } from './strings';

/** The chat room's bar. Plain Markdown works. `wait`: seconds left of the site's wait between messages. */
export function ChatComposer({ wait, onSend }: { wait: number; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <MessageBar
      value={text}
      onChangeText={setText}
      placeholder={s.field}
      sendLabel={wait > 0 ? s.sendWait(wait) : s.sendMessage}
      canSend={!!text.trim()}
      wait={wait}
      onSend={() => {
        if (!guardWrite()) return;
        onSend(text.trim());
        setText('');
      }}
    />
  );
}
