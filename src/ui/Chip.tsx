import type { ReactNode } from 'react';
import { type PressableProps, StyleSheet, useWindowDimensions, View } from 'react-native';
import { count } from '@/lib/format';
import { prefixChips, type ThemeColors, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { AnimatedPressable, usePressScale } from './motion';
import { Text } from './Text';

/** Red count badge for alerts and messages. Hidden at 0. Announce the count on the parent control. */
export function Badge({ count, ring }: { count: number; ring?: string }) {
  const t = useTheme();
  if (!count) return null;
  return (
    <View style={[styles.badge, { backgroundColor: t.colors.badge, borderColor: ring ?? t.colors.bg }]}>
      <Text variant="caption" color="onBadge" tabular style={styles.badgeText}>
        {count > 99 ? '99+' : count}
      </Text>
    </View>
  );
}

/** Unread count pill on forum rows (brick red). */
export function CountPill({ count }: { count: number }) {
  const t = useTheme();
  if (!count) return null;
  return (
    <View style={[styles.pill, { backgroundColor: t.colors.action }]}>
      <Text variant="footnote" weight="700" color="onAction" tabular>
        {count > 999 ? '999+' : count}
      </Text>
    </View>
  );
}

/** Red unread dot. Colour is never the only cue: pair it with bold text and say "Unread" in the row label. */
export function UnreadDot({ size = 8 }: { size?: number }) {
  const t = useTheme();
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.colors.action }} />;
}

/** Thread prefix ("Question", "Answered:"), coloured from the prefixChips token. */
export function PrefixChip({ label }: { label: string }) {
  const [bg, fg] = prefixChips[label] ?? prefixChips['Closed:'];
  return (
    <View style={[styles.prefix, { backgroundColor: bg }]}>
      <Text variant="footnote" weight="700" style={{ color: fg }}>
        {label.replace(/:$/, '')}
      </Text>
    </View>
  );
}

/**
 * Speech bubble and post count on thread rows. Takes the site's reply count (posts = replies + 1) and hides when
 * it's unknown. Decorative: put `s.common.posts(replies + 1)` in the row's label.
 */
export function PostCount({ replies, color = 'ink3' }: { replies?: number; color?: keyof ThemeColors }) {
  const t = useTheme();
  // The bubble grows with the number next to it (system and in-app text size).
  const size = Math.round(13 * Math.min(useWindowDimensions().fontScale, 2) * t.textScale);
  if (replies === undefined) return null;
  return (
    <View style={styles.postCount}>
      <Icon name="forum" size={size} color={color} />
      <Text variant="footnote" weight="600" color={color} tabular>
        {count(replies + 1)}
      </Text>
    </View>
  );
}

export type ChipProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  selected?: boolean;
  /** Dark navy chip, for the active sort. */
  strong?: boolean;
  icon?: IconName;
  /** Custom leading element (e.g. a reaction image), shown before the label. Decorative. */
  leading?: ReactNode;
  /** Shows an × and says "remove" to screen readers. */
  removable?: boolean;
  /** One line, cut with an ellipsis; the chip shrinks to fit its row. The full label is still read out. */
  truncate?: boolean;
};

/** Filter / scope chip. */
export function Chip({ label, selected, strong, icon, leading, removable, truncate, ...rest }: ChipProps) {
  const t = useTheme();
  const bg = strong ? t.colors.navy : selected ? t.colors.container : t.colors.surface;
  const fg = strong ? 'onNavy' : selected ? 'onContainer' : 'ink2';
  const press = usePressScale(0.96, rest);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected || !!strong }}
      accessibilityLabel={removable ? `${label}, remove filter` : label}
      hitSlop={6}
      {...rest}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.chip,
        { backgroundColor: bg, minHeight: t.size.buttonHeightSmall },
        !selected && !strong && t.elevation.card,
        truncate && styles.shrink,
        press.style,
      ]}
    >
      {icon && <Icon name={icon} size={14} color={fg} />}
      {leading}
      <Text
        variant="subhead"
        weight="600"
        color={fg}
        numberOfLines={truncate ? 1 : undefined}
        style={truncate && styles.shrink}
      >
        {label}
      </Text>
      {removable && <Icon name="close" size={12} color={fg} />}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  postCount: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: { fontSize: 11, lineHeight: 14 },
  pill: {
    minWidth: 28,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefix: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2, alignSelf: 'flex-start' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14 },
  shrink: { flexShrink: 1 },
});
