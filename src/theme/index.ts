import { Appearance, type ImageStyle, StyleSheet, type TextStyle, useColorScheme, type ViewStyle } from 'react-native';
import { useMMKVNumber } from 'react-native-mmkv';
import { keys, storage } from '@/services/storage';
import { type ColorScheme, theme } from './tokens';

export * from './tokens';

export type AppearancePref = 'system' | 'light' | 'dark';
export type Theme = ReturnType<typeof theme> & { scheme: ColorScheme; textScale: number };

// One object per (scheme, textScale), so identity is stable and makeStyles can cache on it.
const cache = new Map<string, Theme>();
const themeFor = (scheme: ColorScheme, textScale: number): Theme => {
  const key = `${scheme}:${textScale}`;
  let t = cache.get(key);
  if (!t) cache.set(key, (t = { ...theme(scheme), scheme, textScale }));
  return t;
};

/** Current theme. Follows the system appearance unless overridden in Settings (`setAppearance`). */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [textScale = 1] = useMMKVNumber(keys.textScale, storage);
  return themeFor(scheme, textScale);
}

/** App-wide light/dark override; native controls, sheets and the tab bar follow it too. */
export function setAppearance(a: AppearancePref) {
  storage.set(keys.appearance, a);
  Appearance.setColorScheme(a === 'system' ? 'unspecified' : a);
}

/** Apply the saved appearance at startup. */
export function restoreAppearance() {
  const a = storage.getString(keys.appearance) as AppearancePref | undefined;
  if (a && a !== 'system') Appearance.setColorScheme(a);
}

/** `const useStyles = makeStyles((t) => ({ row: { padding: t.space.l } }))`, then `useStyles()` in the component. */
type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function makeStyles<T extends NamedStyles<T>>(fn: (t: Theme) => T) {
  const styles = new WeakMap<Theme, T>();
  return (): T => {
    const t = useTheme();
    let s = styles.get(t);
    if (!s) styles.set(t, (s = StyleSheet.create(fn(t)) as T));
    return s;
  };
}
