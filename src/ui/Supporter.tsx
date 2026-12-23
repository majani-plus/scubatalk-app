import { StyleSheet, View } from 'react-native';
import { brand, useTheme } from '@/theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** A ScubaBoard paid membership, from the site's own label next to a member's name. */
export const supporterBadge = (badges?: readonly string[]) =>
  badges?.find((b) => /^ScubaBoard\b.*\b(Supporter|Sponsor)\b/i.test(b));

/** ScubaBoard's own team, from the site's "Staff member" label. */
export const staffBadge = (badges?: readonly string[]) => badges?.find((b) => /^staff\b/i.test(b));

/** The mark on a member's avatar and the Me tab: a star for supporters, a shield for staff. Decorative: say the badge in the parent's label. */
export function SupporterStar({ size, ring, staff }: { size: number; ring?: string; staff?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        styles.star,
        { width: size, height: size, borderRadius: size / 2, borderColor: ring ?? t.colors.surface },
        staff && { backgroundColor: t.colors.navy },
      ]}
    >
      <Icon name={staff ? 'staff' : 'star'} size={size * 0.56} color="#FFFFFF" filled />
    </View>
  );
}

/** A member label as a chip: supporters' in ScubaBoard red with the star, staff in navy with the shield, the rest neutral. */
export function MemberBadge({ label }: { label: string }) {
  const t = useTheme();
  const supporter = !!supporterBadge([label]);
  const staff = !!staffBadge([label]);
  const ink = staff ? 'onNavy' : supporter ? 'onActionTint' : 'onContainer';
  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: staff ? t.colors.navy : supporter ? t.colors.actionTint : t.colors.container,
          borderRadius: t.radius.chip,
          paddingHorizontal: t.space.m,
          paddingVertical: t.space.xs,
          gap: t.space.xs,
        },
      ]}
    >
      {(staff || supporter) && <Icon name={staff ? 'staff' : 'star'} size={13} color={ink} filled />}
      <Text variant="footnote" weight="700" color={ink} style={styles.label}>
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
