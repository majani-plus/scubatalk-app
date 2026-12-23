import { StyleSheet, View } from 'react-native';
import { brand, useTheme } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** A ScubaBoard paid membership, from the site's own label next to a member's name. */
export const supporterBadge = (badges?: readonly string[]) =>
  badges?.find((b) => /^ScubaBoard\b.*\b(Supporter|Sponsor)\b/i.test(b));

/** The star on a supporter's avatar and the Me tab. Decorative: say "ScubaBoard Supporter" in the parent's label. */
export function SupporterStar({ size, ring }: { size: number; ring?: string }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.star,
        { width: size, height: size, borderRadius: size / 2, borderColor: ring ?? t.colors.surface },
      ]}
    >
      <Icon name="star" size={size * 0.56} color="#FFFFFF" filled />
    </View>
  );
}

/** A member label as a chip: supporters' in ScubaBoard red with the star, the rest neutral. */
export function MemberBadge({ label }: { label: string }) {
  const t = useTheme();
  const supporter = !!supporterBadge([label]);
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: supporter ? t.colors.actionTint : t.colors.container,
          borderRadius: t.radius.chip,
          paddingHorizontal: t.space.m,
          paddingVertical: t.space.xs,
          gap: t.space.xs,
        },
      ]}
    >
      {supporter && <Icon name="star" size={13} color="onActionTint" filled />}
      <Text variant="footnote" weight="700" color={supporter ? 'onActionTint' : 'onContainer'} style={styles.label}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  star: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, backgroundColor: brand.logoRed },
  chip: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  label: { flexShrink: 1 },
});
