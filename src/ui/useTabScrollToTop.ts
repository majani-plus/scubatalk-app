import { useScrollToTop } from 'expo-router';
import { useRef } from 'react';
import { Platform } from 'react-native';

/**
 * A ref for a tab's root list that scrolls it to the top when its tab is tapped again (expo-router's
 * `useScrollToTop`; it acts only on the stack's first screen). Android only: iOS NativeTabs already
 * scrolls natively, honouring the automatic content inset that `scrollToOffset(0)` would tuck under the
 * status bar.
 */
export function useTabScrollToTop<T>() {
  const ref = useRef<T>(null);
  const none = useRef(null);
  useScrollToTop((Platform.OS === 'android' ? ref : none) as Parameters<typeof useScrollToTop>[0]);
  return ref;
}
