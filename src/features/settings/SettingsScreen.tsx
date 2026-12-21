import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { type Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { PushRow } from '@/features/push/PushRow';
import { useMMKVBoolean, useMMKVString } from 'react-native-mmkv';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openTerms, signOut } from '@/features/account/auth';
import { useBlockedMembers } from '@/features/profile/queries';
import { setKeywords } from '@/features/safety/filters';
import { useSession } from '@/sdk/session';
import { keys, storage } from '@/services/storage';
import { s } from '@/strings';
import { type AppearancePref, makeStyles, setAppearance, useTheme } from '@/theme';
import { Button, type IconName, ListGroup, Row, ScreenHeader, SegmentedTabs, Text, TextField } from '@/ui';
import { formatKeywords, KEYWORDS_KEY, parseKeywords } from './keywords';
import { Label, SwitchRow } from './account/AccountForm';
import { ss } from './strings';

const CRASH_REPORTS = 'settings.crashReports';
const TEXT_SCALES = [0.9, 1, 1.15, 1.3] as const;
const PRIVACY_URL = 'https://scubatalk.app/privacy';
const FEEDBACK_URL = 'https://feedback.scubatalk.app';

const accountPages: { title: string; icon: IconName; href: Href }[] = [
  { title: ss.profile, icon: 'me', href: '/account/profile' as Href },
  { title: ss.signature, icon: 'edit', href: '/account/signature' as Href },
  { title: ss.privacy, icon: 'lock', href: '/account/privacy' as Href },
  { title: ss.preferences, icon: 'settings', href: '/account/preferences' as Href },
  { title: ss.security, icon: 'lock', href: '/account/security' as Href },
  { title: ss.twoStep, icon: 'key', href: '/account/two-step' as Href },
];

/** "1.0.0 (9)": the store version and the build number (same on iOS and Android). */
const versionLabel = () => {
  const v = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '';
  return Application.nativeBuildVersion ? `${v} (${Application.nativeBuildVersion})` : v;
};

/** Pre-fills the bug form's device field (editable there, seen only by the team). */
const bugReportUrl = () => {
  const device = [
    `ScubaTalk ${versionLabel()}`,
    `${Device.osName ?? ''} ${Device.osVersion ?? ''}`.trim(),
    Device.modelName,
  ]
    .filter(Boolean)
    .join(', ');
  return `${FEEDBACK_URL}/new?type=issue&device=${encodeURIComponent(device)}`;
};

export function SettingsScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn } = useSession();
  const [appearance = 'system'] = useMMKVString(keys.appearance, storage);
  const [crash, setCrash] = useMMKVBoolean(CRASH_REPORTS, storage);
  const blocked = useBlockedMembers(loggedIn);
  const [keywords, setKeywordText] = useState(() => formatKeywords(storage.getString(KEYWORDS_KEY)));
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
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.s }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="largeTitle" accessibilityRole="header">
          {ss.title}
        </Text>

        {loggedIn && (
          <>
            <Label text={ss.account} />
            <ListGroup>
              {accountPages.map((p) => (
                <Row key={p.title} title={p.title} icon={p.icon} chevron onPress={() => router.push(p.href)} />
              ))}
            </ListGroup>
          </>
        )}

        <Label text={ss.app} />
        <ListGroup>
          <View style={st.field}>
            <Text variant="headline" weight="500">
              {ss.appearance}
            </Text>
            <SegmentedTabs
              options={(['system', 'light', 'dark'] as const).map((v) => ({ value: v, label: ss.appearances[v] }))}
              value={appearance as AppearancePref}
              onChange={setAppearance}
            />
          </View>
          <View style={st.field}>
            <Text variant="headline" weight="500">
              {ss.textSize}
            </Text>
            <SegmentedTabs
              options={TEXT_SCALES.map((v, i) => ({ value: String(v), label: ss.textSizes[i] }))}
              value={String(t.textScale)}
              onChange={(v) => storage.set(keys.textScale, Number(v))}
            />
          </View>
          <SwitchRow title={ss.crashReports} subtitle={ss.crashReportsNote} value={crash ?? true} onChange={setCrash} />
          <PushRow />
        </ListGroup>

        <Label text={ss.content} />
        <ListGroup>
          <Row
            title={ss.blocked}
            icon="block"
            trailing={<Value text={String(blocked.ids.length)} />}
            chevron
            // Guests block too (kept on the phone), so the list opens for everyone.
            onPress={() => router.push('/account/blocked' as Href)}
          />
          <View style={st.field}>
            <TextField
              label={ss.keywords}
              placeholder={ss.keywordsPlaceholder}
              value={keywords}
              onChangeText={(text) => {
                setKeywordText(text);
                // Saved as you type: leaving Settings straight from the field never fired onEndEditing.
                setKeywords(parseKeywords(text));
              }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
            />
            <Text variant="footnote" color="ink2">
              {ss.keywordsHelp}
            </Text>
          </View>
        </ListGroup>

        <Label text={ss.about} />
        <ListGroup>
          <Row title={ss.version} trailing={<Value text={versionLabel()} />} />
          <Row title={ss.whatsNew} icon="list" chevron onPress={() => router.push('/whats-new' as Href)} />
          <Row
            title={ss.suggestIdea}
            subtitle={ss.feedbackBoard}
            icon="new"
            chevron
            onPress={() => WebBrowser.openBrowserAsync(`${FEEDBACK_URL}/new?type=idea`)}
          />
          <Row
            title={ss.reportProblem}
            icon="error"
            chevron
            onPress={() => WebBrowser.openBrowserAsync(bugReportUrl())}
          />
          <Row
            title={ss.contact}
            subtitle={ss.email}
            icon="messages"
            chevron
            onPress={() => Linking.openURL(`mailto:${ss.email}`).catch(() => {})}
          />
          <Row title={ss.privacyPolicy} icon="lock" chevron onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
          <Row title={ss.terms} icon="report" chevron onPress={() => openTerms()} />
          <Row title={ss.openSource} subtitle={ss.licence} icon="star" />
        </ListGroup>
        <Text variant="footnote" color="ink2" style={st.note}>
          {s.unofficial}
        </Text>

        {loggedIn && (
          <Button
            variant="tonal"
            icon="signOut"
            title={ss.signOut}
            loading={signingOut}
            onPress={confirmSignOut}
            style={{ marginTop: t.space.l }}
          />
        )}
      </ScrollView>
    </View>
  );
}

function Value({ text }: { text: string }) {
  return (
    <Text variant="subhead" color="ink2">
      {text}
    </Text>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  field: { padding: t.space.l, gap: t.space.s },
  note: { paddingHorizontal: t.space.xs, marginTop: t.space.s },
}));
