import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, type PressableProps, StyleSheet, View, type ViewProps } from 'react-native';
import { useTheme } from '@/theme';
import { ROW_PRESS_DELAY } from './motion';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Rounded surface card (radius 24). `post` uses the post radius (26). */
export function Card({ style, post, ...rest }: ViewProps & { post?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        { backgroundColor: t.colors.surface, borderRadius: post ? t.radius.post : t.radius.card, padding: t.space.l },
        t.elevation.card,
        style,
      ]}
      {...rest}
    />
  );
}

/** Grouped list (radius 22) with hairlines between rows. */
export function ListGroup({ children, style, ...rest }: ViewProps) {
  const t = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View
      style={[
        { backgroundColor: t.colors.surface, borderRadius: t.radius.rowGroup, overflow: 'hidden' },
        t.elevation.card,
        style,
      ]}
      {...rest}
    >
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <Divider inset={t.space.l} />}
          {c}
        </Fragment>
      ))}
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.colors.line, marginLeft: inset }} />;
}

export type RowProps = Omit<PressableProps, 'children'> & {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Bold title and filled icon tile. */
  unread?: boolean;
  /** Anything on the right before the chevron (count pill, switch, value). */
  trailing?: ReactNode;
  chevron?: boolean;
  /** Extra words for screen readers ("12 unread"). */
  a11yExtra?: string;
};

/** Settings-style / forum-style row with an optional icon tile. Min 44pt; grows with text size. */
export function Row({ title, subtitle, icon, unread, trailing, chevron, a11yExtra, onPress, ...rest }: RowProps) {
  const t = useTheme();
  const label = [unread && 'Unread', title, subtitle, a11yExtra].filter(Boolean).join(', ');
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={onPress ? { color: t.colors.fill } : undefined}
      style={({ pressed }) => [
        styles.row,
        { padding: t.space.l, gap: t.space.m, minHeight: t.size.touchMin },
        pressed && !!onPress && { backgroundColor: t.colors.fill },
      ]}
      {...rest}
    >
      {icon && (
        <View
          style={[
            styles.tile,
            {
              width: t.size.iconTile,
              height: t.size.iconTile,
              borderRadius: t.radius.tile,
              backgroundColor: unread ? t.colors.container : t.colors.fill,
            },
          ]}
        >
          <Icon name={icon} filled={unread} color={unread ? 'navy' : 'iconMuted'} />
        </View>
      )}
      <View style={styles.text}>
        <Text variant="headline" weight={unread ? '700' : '500'}>
          {title}
        </Text>
        {!!subtitle && (
          <Text variant="footnote" color="ink2" numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {trailing}
      {chevron && <Icon name="chevron" size={14} color="iconMuted" />}
    </Pressable>
  );
}

/** Section title row: "Explore Diving · 9 forums", "Pick up where you left off · See all". */
export function SectionHeader({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.section, { paddingHorizontal: t.space.xs, marginTop: t.space.xxl, marginBottom: t.space.m }]}>
      <Text variant="title3" accessibilityRole="header" style={styles.text}>
        {title}
      </Text>
      {!!detail && (
        <Text variant="subhead" color="ink3">
          {detail}
        </Text>
      )}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
