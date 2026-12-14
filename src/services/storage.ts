import { createMMKV } from 'react-native-mmkv';
import { DEMO } from '@/features/demo/flag';

/** Small, non-secret app state: settings, drafts, query cache. Secrets go in expo-secure-store. Demo mode keeps its own. */
export const storage = createMMKV({ id: DEMO ? 'scubatalk-demo' : 'scubatalk' });

export const keys = {
  appearance: 'settings.appearance',
  textScale: 'settings.textScale',
} as const;
