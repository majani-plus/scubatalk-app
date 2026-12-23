import { type Href, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { PushRow } from '@/features/push/PushRow';
import { useMMKVBoolean, useMMKVString } from 'react-native-mmkv';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBlockedMembers } from '@/features/profile/queries';
import { setKeywords } from '@/features/safety/filters';
import { useLinkHandling } from '@/lib/links';
import { usePreferIpv4 } from '@/lib/network';
import { su } from '@/features/support/strings';
import { openSupport, useSupporter } from '@/features/support/support';
import { useSession } from '@/sdk/session';
import { CRASH_REPORTS } from '@/services/sentry';
import { keys, storage } from '@/services/storage';
import { type AppearancePref, makeStyles, setAppearance, useTheme } from '@/theme';
import { ListGroup, Row, ScreenHeader, SegmentedTabs, Text, TextField } from '@/ui';
import { formatKeywords, KEYWORDS_KEY, parseKeywords } from './keywords';
import { Label, SwitchRow, Value } from './account/AccountForm';
import { ss } from './strings';

const TEXT_SCALES = [0.9, 1, 1.15, 1.3] as const;

export function SettingsScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn } = useSession();
  const { canAsk } = useSupporter();
  const [appearance = 'system'] = useMMKVString(keys.appearance, storage);
  const [crash, setCrash] = useMMKVBoolean(CRASH_REPORTS, storage);
  const blocked = useBlockedMembers(loggedIn);
  const [keywords, setKeywordText] = useState(() => formatKeywords(storage.getString(KEYWORDS_KEY)));
  const links = useLinkHandling();
  const [ipv4, setIpv4] = usePreferIpv4();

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
          <PushRow />
          {links.supported && (
            <SwitchRow
              title={ss.openLinks}
              subtitle={ss.openLinksNote}
              value={links.enabled ?? false}
              // Android decides: the switch opens its "Open by default" screen.
              onChange={links.openSettings}
            />
          )}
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

        {canAsk && (
          <>
            <Label text={su.title} />
            <ListGroup>
              <Row title={su.removeAds} subtitle={su.removeAdsNote} icon="star" chevron onPress={openSupport} />
            </ListGroup>
          </>
        )}

        <Label text={ss.advanced} />
        <ListGroup>
          <SwitchRow title={ss.crashReports} subtitle={ss.crashReportsNote} value={crash ?? true} onChange={setCrash} />
          <SwitchRow title={ss.preferIpv4} value={ipv4} onChange={setIpv4} />
          <Row title={ss.connectionTest} chevron onPress={() => router.push('/connection-test' as Href)} />
        </ListGroup>
        <Text variant="footnote" color="ink2" style={st.note}>
          {ss.preferIpv4Note}
        </Text>
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  field: { padding: t.space.l, gap: t.space.s },
  note: { paddingHorizontal: t.space.xs, marginTop: t.space.s },
}));
