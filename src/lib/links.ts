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

export function useLinkHandling(): LinkHandling {
  return { supported: false, enabled: undefined, openSettings: () => {} };
}
