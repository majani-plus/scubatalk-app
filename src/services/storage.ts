import { createMMKV } from 'react-native-mmkv';

/** Small, non-secret app state: settings, drafts, query cache. Secrets go in expo-secure-store. */
export const storage = createMMKV({ id: 'scubatalk' });

export const keys = {
  appearance: 'settings.appearance',
  textScale: 'settings.textScale',
} as const;
