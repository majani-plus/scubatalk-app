import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { type ThemeColors, useTheme } from '@/theme';
import type { DiveKind } from './dive';

type Name = Extract<SymbolViewProps['name'], { ios?: unknown }>;

/** Profile-only glyphs (not in the kit's icon set). Decorative: the row around it carries the label. */
const glyphs: Record<DiveKind | 'location' | 'joined' | 'activity', Name> = {
  diver: { ios: 'figure.open.water.swim', android: 'scuba_diving' },
  years: { ios: 'calendar', android: 'calendar_month' },
  dives: { ios: 'water.waves', android: 'waves' },
  agency: { ios: 'checkmark.seal', android: 'verified' },
  level: { ios: 'rosette', android: 'military_tech' },
  rebreather: { ios: 'wind', android: 'air' },
  equipment: { ios: 'backpack', android: 'backpack' },
  other: { ios: 'info.circle', android: 'info' },
  location: { ios: 'mappin.and.ellipse', android: 'location_on' },
  joined: { ios: 'calendar', android: 'calendar_month' },
  activity: { ios: 'text.bubble', android: 'chat_bubble' },
};

export type ProfileGlyph = keyof typeof glyphs;

export function ProfileIcon({
  name,
  size,
  color = 'ink2',
}: {
  name: ProfileGlyph;
  size?: number;
  color?: keyof ThemeColors;
}) {
  const t = useTheme();
  return (
    <SymbolView
      name={glyphs[name]}
      size={size ?? t.size.icon}
      tintColor={t.colors[color]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
