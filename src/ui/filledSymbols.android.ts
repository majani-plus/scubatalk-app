import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { loadAsync } from 'expo-font';

/**
 * Material Symbols' filled instance (same code points as the outline font SymbolView uses), for `filled`
 * icons: the tab bar's selected item, a set bookmark. Android only (iOS has SF Symbols' .fill names).
 * Loaded up front: SymbolView loads its font only when it mounts, so an icon that turns filled later
 * would draw before its font is in.
 */
export const filledWeight: { name: string; font: number } | undefined = {
  name: 'MaterialSymbols_400Regular_Filled',
  font: MaterialSymbols_400Regular_Filled,
};
void loadAsync({ [filledWeight.name]: filledWeight.font }).catch(() => {});
