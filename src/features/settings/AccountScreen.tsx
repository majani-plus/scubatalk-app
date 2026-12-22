import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { signOut } from '@/features/account/auth';
import { useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Button, type IconName, ListGroup, Row, ScreenHeader, Text } from '@/ui';
import { ss } from './strings';

const accountPages: { title: string; icon: IconName; href: Href }[] = [
  { title: ss.profile, icon: 'me', href: '/account/profile' as Href },
  { title: ss.signature, icon: 'edit', href: '/account/signature' as Href },
  { title: ss.privacy, icon: 'lock', href: '/account/privacy' as Href },
  { title: ss.preferences, icon: 'settings', href: '/account/preferences' as Href },
  { title: ss.security, icon: 'lock', href: '/account/security' as Href },
  { title: ss.twoStep, icon: 'key', href: '/account/two-step' as Href },
];

/** Me › Account: the ScubaBoard account settings pages, then sign out. */
export function AccountScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  const confirmSignOut = () =>
    Alert.alert(ss.signOutConfirm, ss.signOutText, [
      { text: ss.cancel, style: 'cancel' },
      {
        text: ss.signOut,
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          await signOut();
          router.back();
        },
      },
    ]);

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.l }}
      >
        <Text variant="largeTitle" accessibilityRole="header">
          {ss.account}
        </Text>
        {/* Signing out re-renders this as a guest for a moment before it closes. */}
        {loggedIn && (
          <>
            <ListGroup>
              {accountPages.map((p) => (
                <Row key={p.title} title={p.title} icon={p.icon} chevron onPress={() => router.push(p.href)} />
              ))}
            </ListGroup>
            <Button variant="tonal" icon="signOut" title={ss.signOut} loading={signingOut} onPress={confirmSignOut} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
}));
