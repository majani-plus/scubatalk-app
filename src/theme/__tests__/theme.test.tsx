import { renderHook } from '@testing-library/react-native';
import * as RN from 'react-native';
import { makeStyles, useTheme } from '@/theme';

const useStyles = makeStyles((t) => ({ box: { backgroundColor: t.colors.bg, padding: t.space.l } }));

test('theme follows the color scheme and styles are cached per theme', async () => {
  const spy = jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
  const a = await renderHook(() => [useTheme(), useStyles()] as const);
  const b = await renderHook(() => [useTheme(), useStyles()] as const);
  expect(a.result.current[0].scheme).toBe('dark');
  expect(a.result.current[1]).toBe(b.result.current[1]);
  spy.mockReturnValue('light');
  const c = await renderHook(() => useStyles());
  expect(c.result.current.box.backgroundColor).toBe('#E9EEF4');
  spy.mockRestore();
});
