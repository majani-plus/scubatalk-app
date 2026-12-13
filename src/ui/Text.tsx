import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { type ThemeColors, type type as typeScale, useTheme } from '@/theme';

export type TextVariant = keyof typeof typeScale;

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  /** A palette role, e.g. 'ink2', 'link', 'actionText'. */
  color?: keyof ThemeColors;
  weight?: TextStyle['fontWeight'];
  /** Tabular numerals, for counts and times. */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
};

/** All app text. Scales with the system font size and the in-app text size setting. */
export function Text({ variant = 'bodyUI', color = 'ink', weight, tabular, align, style, ...rest }: TextProps) {
  const t = useTheme();
  const v = t.type[variant] as TextStyle;
  const s = t.textScale;
  return (
    <RNText
      maxFontSizeMultiplier={3}
      {...rest}
      style={[
        v,
        s !== 1 && { fontSize: (v.fontSize ?? 16) * s, lineHeight: (v.lineHeight ?? 20) * s },
        { color: t.colors[color] },
        weight && { fontWeight: weight },
        tabular && { fontVariant: ['tabular-nums'] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
