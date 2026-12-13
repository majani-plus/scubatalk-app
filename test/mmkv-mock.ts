// In-memory stand-in for react-native-mmkv (its Nitro native module isn't available in Jest).
import { useSyncExternalStore } from 'react';

const createMMKV = () => {
  const data = new Map<string, string | number | boolean>();
  const listeners = new Set<(key: string) => void>();
  const emit = (key: string) => {
    for (const l of listeners) l(key);
  };
  return {
    set: (k: string, v: string | number | boolean) => (data.set(k, v), emit(k)),
    getString: (k: string) => data.get(k) as string | undefined,
    getNumber: (k: string) => data.get(k) as number | undefined,
    getBoolean: (k: string) => data.get(k) as boolean | undefined,
    contains: (k: string) => data.has(k),
    remove: (k: string) => (data.delete(k), emit(k)),
    clearAll: () => {
      const ks = [...data.keys()];
      data.clear();
      ks.forEach(emit);
    },
    getAllKeys: () => [...data.keys()],
    addOnValueChangedListener: (l: (key: string) => void) => (listeners.add(l), { remove: () => listeners.delete(l) }),
  };
};
const hook = (get: 'getString' | 'getNumber' | 'getBoolean') => (key: string, s: ReturnType<typeof createMMKV>) => {
  const value = useSyncExternalStore(
    (cb: () => void) => s.addOnValueChangedListener((k) => k === key && cb()).remove,
    () => s[get](key),
  );
  return [value, (v: unknown) => (v === undefined ? s.remove(key) : s.set(key, v as string))];
};
export { createMMKV };
export const useMMKVString = hook('getString');
export const useMMKVNumber = hook('getNumber');
export const useMMKVBoolean = hook('getBoolean');
