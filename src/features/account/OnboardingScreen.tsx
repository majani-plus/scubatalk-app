import { router } from 'expo-router';
import { Image, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { storage } from '@/services/storage';
import { s } from '@/strings';
import { makeStyles, type ThemeColors, useTheme } from '@/theme';
import { Button, Icon, type IconName, Text } from '@/ui';
import { signUpLinkEnabled } from './auth';

export const ONBOARDED = 'onboarding.done';
const icon = require('@/../assets/icon/ios-default.png');

const benefits: { icon: IconName; bg: keyof ThemeColors; fg: keyof ThemeColors; bold: string; rest: string }[] = [
  { icon: 'list', bg: 'container', fg: 'navy', bold: 'Read everything', rest: ', no account needed' },
  { icon: 'reply', bg: 'actionTint', fg: 'onActionTint', bold: 'Reply, react', rest: ' and get alerts' },
  {
    icon: 'solution',
    bg: 'successContainer',
    fg: 'onSuccessContainer',
    bold: 'Free and open source.',
    rest: ' No ads, no tracking',
  },
];

/** First launch: what the app is, the unofficial notice, then log in or browse as a guest. */
export function OnboardingScreen() {
  const t = useTheme();
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const done = (next?: '/login') => {
    storage.set(ONBOARDED, true);
    router.replace('/');
    if (next) router.push(next);
  };
  return (
    <ScrollView style={sty.screen} contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
      <View style={[sty.hero, { paddingTop: insets.top + t.space.huge }]}>
        <Image source={icon} style={sty.icon} accessibilityIgnoresInvertColors />
        <Text variant="largeTitle" color="onNavy" accessibilityRole="header">
          {s.appName}
        </Text>
        <Text variant="bodyUI" color="onNavyMuted" align="center">
          The ScubaBoard forums, made for your phone.
        </Text>
      </View>
      <View style={[sty.sheet, { paddingBottom: insets.bottom + t.space.xl }]}>
        {benefits.map((b) => (
          <View key={b.bold} style={sty.benefit}>
            <View style={[sty.tile, { backgroundColor: t.colors[b.bg] }]}>
              <Icon name={b.icon} color={b.fg} size={18} />
            </View>
            <Text variant="bodyUI" style={sty.flex}>
              <Text variant="bodyUI" weight="700">
                {b.bold}
              </Text>
              {b.rest}
            </Text>
          </View>
        ))}
        <View style={sty.notice}>
          <Text variant="footnote" color="ink2">
            {s.unofficial}
          </Text>
        </View>
        <Button title="Log in" block onPress={() => done('/login')} />
        <Button title="Browse as guest" variant="tonal" block onPress={() => done()} />
        {signUpLinkEnabled && (
          <Button
            variant="plain"
            title="New to ScubaBoard? Create an account"
            onPress={() => router.push({ pathname: '/web', params: { purpose: 'signup' } })}
          />
        )}
      </View>
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.navy },
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: t.space.m, paddingHorizontal: t.space.xxl, paddingBottom: t.space.xxxl },
  icon: { width: 108, height: 108, borderRadius: 26, marginBottom: t.space.m },
  sheet: {
    flexGrow: 1,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    padding: t.space.xxl,
    gap: t.space.l,
  },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  tile: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  notice: { backgroundColor: t.colors.fill, borderRadius: t.radius.input, padding: t.space.m },
}));
