import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import type { AccountUpgrade } from 'scubatalk-sdk';
import { db } from '@/sdk/client';
import { brand, makeStyles, useTheme } from '@/theme';
import { Button, Icon, MemberBadge, Skeleton, SupporterStar, Text, useSheetClose } from '@/ui';
import { su } from './strings';
import { openUpgrade, useSupporter } from './support';

/**
 * Becoming a supporting member: why, what you get, and ScubaBoard's memberships with its own current prices. Paying
 * happens on ScubaBoard's payment page in the browser. Without prices (offline, changed page) one button leads there.
 */
export function SupportSheet() {
  const t = useTheme();
  const st = useStyles();
  const { height } = useWindowDimensions();
  const close = useSheetClose();
  const { badge } = useSupporter();
  const q = useQuery({
    queryKey: ['upgrades'],
    // Cheapest first; the site lists them in no useful order.
    queryFn: async ({ signal }) => (await db.account.upgrades.list({ signal })).sort((a, b) => cost(a) - cost(b)),
    enabled: !badge,
  });
  const [picked, setPicked] = useState<number>();
  const [opening, setOpening] = useState(false);
  const choice = q.data?.find((u) => u.id === picked) ?? q.data?.[0];

  const go = async () => {
    setOpening(true);
    await openUpgrade(choice);
    setOpening(false);
  };

  return (
    <View style={{ maxHeight: height * 0.88 }}>
      <ScrollView contentContainerStyle={st.content} showsVerticalScrollIndicator={false}>
        <View style={st.hero}>
          <View style={st.bubble} />
          <SupporterStar size={60} ring={t.colors.onNavy} />
          <Text variant="title1" color="onNavy" align="center" accessibilityRole="header">
            {badge ? su.thanksTitle : su.heroTitle}
          </Text>
          <Text variant="subhead" color="onNavyMuted" align="center">
            {badge ? su.thanksText : su.heroText}
          </Text>
          {!!badge && <MemberBadge label={badge} />}
        </View>

        <Text variant="headline" accessibilityRole="header">
          {su.perksTitle}
        </Text>
        <View style={st.perks}>
          {su.perks.map((p) => (
            <View key={p.title} style={st.perk} accessible>
              <View style={st.tile}>
                <Icon name={p.icon} size={18} color="onActionTint" filled />
              </View>
              <View style={st.flex}>
                <Text variant="subhead" weight="700">
                  {p.title}
                </Text>
                <Text variant="footnote" color="ink2">
                  {p.text}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {!badge && q.isPending && <Skeleton height={150} radius={t.radius.card} />}
        {!badge && !!q.data?.length && (
          <>
            <Text variant="headline" accessibilityRole="header">
              {su.choose}
            </Text>
            <View style={st.options} accessibilityRole="radiogroup">
              {q.data.map((u) => (
                <Option key={u.id} upgrade={u} on={u.id === choice?.id} onPress={() => setPicked(u.id)} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
      <View style={st.foot}>
        {badge ? (
          <Button block variant="tonal" title={su.close} onPress={close} />
        ) : (
          <>
            <Button
              block
              title={choice ? su.go : su.goSite}
              loading={opening || q.isPending}
              onPress={() => void go()}
            />
            <Text variant="caption" color="ink2" align="center">
              {choice ? su.small : su.smallNoPrice}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const cost = (u: AccountUpgrade) => Number(u.price.match(/[\d,]+(\.\d+)?/)?.[0].replace(/,/g, '') ?? 0);

function Option({ upgrade: u, on, onPress }: { upgrade: AccountUpgrade; on: boolean; onPress: () => void }) {
  const st = useStyles();
  const extra = su.extra[u.id];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={[u.title, u.price, extra].filter(Boolean).join(', ')}
      onPress={onPress}
      style={[st.option, on && st.optionOn]}
    >
      <View style={[st.radio, on && st.radioOn]}>{on && <Icon name="check" size={12} color="#FFFFFF" />}</View>
      <View style={st.flex}>
        <Text variant="subhead" weight="700">
          {u.title}
        </Text>
        <Text variant="subhead" color="ink2" tabular>
          {u.price}
        </Text>
        {!!extra && (
          <Text variant="footnote" color="ink2">
            {extra}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  content: { paddingHorizontal: t.space.l, paddingBottom: t.space.l, gap: t.space.m },
  hero: {
    backgroundColor: t.colors.navy,
    borderRadius: t.radius.card,
    padding: t.space.xl,
    gap: t.space.s,
    alignItems: 'center',
    overflow: 'hidden',
  },
  bubble: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    top: -70,
    right: -50,
    backgroundColor: t.colors.harbour,
  },
  perks: { gap: t.space.m },
  perk: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.actionTint,
  },
  options: { gap: t.space.s },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    padding: t.space.m,
    borderRadius: t.radius.card,
    borderWidth: 2,
    borderColor: t.colors.line,
    backgroundColor: t.colors.surface,
  },
  optionOn: { borderColor: brand.logoRed },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: t.colors.controlStroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: brand.logoRed, borderColor: brand.logoRed },
  foot: { paddingHorizontal: t.space.l, paddingTop: t.space.m, gap: t.space.s },
}));
