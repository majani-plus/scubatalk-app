import { type Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Image, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openTerms } from '@/features/account/auth';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { ListGroup, Row, ScreenHeader, Text } from '@/ui';
import { Value } from './account/AccountForm';
import { PRIVACY_URL, versionLabel } from './appInfo';
import { ss } from './strings';

const icon = require('@/../assets/icon/ios-default.png');

/** Me › About: version, what's new, the legal pages and the unofficial notice. */
export function AboutScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View style={st.screen}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.l }}
      >
        <View style={st.hero}>
          <Image source={icon} style={st.icon} accessibilityIgnoresInvertColors />
          <Text variant="largeTitle" accessibilityRole="header">
            {s.appName}
          </Text>
        </View>
        <ListGroup>
          <Row title={ss.version} trailing={<Value text={versionLabel()} />} />
          <Row title={ss.whatsNew} icon="list" chevron onPress={() => router.push('/whats-new' as Href)} />
          <Row title={ss.privacyPolicy} icon="lock" chevron onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
          <Row title={ss.terms} icon="report" chevron onPress={() => openTerms()} />
          <Row title={ss.openSource} subtitle={ss.licence} icon="star" />
        </ListGroup>
        <Text variant="footnote" color="ink2" style={st.note}>
          {s.unofficial}
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  hero: { alignItems: 'center', gap: t.space.m, paddingVertical: t.space.l },
  icon: { width: 96, height: 96, borderRadius: 22 },
  note: { paddingHorizontal: t.space.xs },
}));
