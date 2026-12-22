import { useMutation } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { type ConnectionAttempt, formatConnectionReport, runConnectionTest, usePreferIpv4 } from '@/lib/network';
import { makeStyles, useTheme } from '@/theme';
import { Button, Icon, ListGroup, Row, ScreenHeader, Text } from '@/ui';
import { Label } from './account/AccountForm';
import { ct } from './strings';

/** Settings › Advanced › Connection test: what this phone sees when it connects to each of ScubaBoard's addresses. */
export function ConnectionTestScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const [preferIpv4] = usePreferIpv4();
  const test = useMutation({ mutationFn: runConnectionTest });
  const [copied, setCopied] = useState(false);
  const r = test.data;

  const copy = async () => {
    if (!r) return;
    const about = `${Constants.expoConfig?.version ?? ''}, ${Platform.OS} ${Platform.Version}`;
    await Clipboard.setStringAsync(formatConnectionReport(r, about));
    setCopied(true);
  };

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.s }}
      >
        <Text variant="largeTitle" accessibilityRole="header">
          {ct.title}
        </Text>
        <Text variant="subhead" color="ink2">
          {ct.intro}
        </Text>
        <ListGroup style={st.group}>
          <Row
            title={ct.preferIpv4}
            trailing={
              <Text variant="subhead" color="ink2">
                {preferIpv4 ? ct.on : ct.off}
              </Text>
            }
          />
        </ListGroup>
        <Button
          title={r ? ct.runAgain : ct.run}
          loading={test.isPending}
          onPress={() => {
            setCopied(false);
            test.mutate();
          }}
          style={st.button}
        />

        {r && (
          <>
            <Label text={`${ct.results}: ${r.host}`} />
            <ListGroup>
              {r.attempts.length ? (
                r.attempts.map((a) => <Attempt key={a.address} a={a} />)
              ) : (
                <Row title={ct.noAddresses} />
              )}
            </ListGroup>
            <Button
              variant="tonal"
              icon={copied ? 'check' : undefined}
              title={copied ? ct.copied : ct.copy}
              onPress={copy}
              style={st.button}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Attempt({ a }: { a: ConnectionAttempt }) {
  const st = useStyles();
  return (
    <View style={st.attempt} accessible>
      <Text variant="headline" weight="500" selectable>
        {a.family} {a.address}
      </Text>
      <View style={st.steps}>
        <Step label={ct.tcp} ok={a.tcp} ms={a.tcp ? a.tcpMs : a.ms} />
        {a.tcp && <Step label={ct.tls} ok={a.tls} ms={a.ms} />}
      </View>
      {!!a.error && (
        <Text variant="footnote" color="ink2" selectable>
          {a.error}
        </Text>
      )}
    </View>
  );
}

function Step({ label, ok, ms }: { label: string; ok: boolean; ms?: number }) {
  const st = useStyles();
  return (
    <View
      style={st.step}
      accessibilityLabel={`${label} ${ok ? ct.ok : ct.failed}${ms === undefined ? '' : `, ${ms} ms`}`}
    >
      <Icon name={ok ? 'check' : 'close'} size={14} color={ok ? 'success' : 'actionText'} />
      <Text variant="subhead" color="ink2">
        {label} {ms === undefined ? '' : `${ms} ms`}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  group: { marginTop: t.space.m },
  button: { marginTop: t.space.m },
  attempt: { padding: t.space.l, gap: t.space.xs },
  steps: { flexDirection: 'row', gap: t.space.l },
  step: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs },
}));
