import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import Links from '../../modules/links';

/**
 * Android only: whether ScubaTalk opens scubaboard.com/community links (Settings › Apps › ScubaTalk ›
 * Open by default). Android 12+ asks the user to approve the domain; the app can read the state and open
 * that screen, not change it. `supported` is false on iOS and where the state can't be read.
 */
export type LinkHandling = {
  supported: boolean;
  /** Undefined while loading. Refreshes when the app comes back to the foreground. */
  enabled: boolean | undefined;
  /** Opens the system screen where the user turns it on or off. */
  openSettings: () => void;
};

// Reading is a quick synchronous system call, so there is no loading state in practice.
const read = () => Links?.getState() ?? { supported: false };
const openSettings = () => Links?.openSettings();

export function useLinkHandling(): LinkHandling {
  const [state, setState] = useState(read);
  useEffect(() => {
    // Back from the system screen: read the (maybe changed) state again.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setState(read());
    });
    return () => sub.remove();
  }, []);
  return { supported: state.supported, enabled: state.enabled, openSettings };
}
