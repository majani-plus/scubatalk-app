import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { sa } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Button, CodeInput, Icon, ScreenHeader, SegmentedTabs, Text, TextField } from '@/ui';
import { afterLogin } from './auth';

const names: Record<string, string> = { totp: sa.twoStep.totp, email: sa.twoStep.email, backup: sa.twoStep.backup };
const help: Record<string, string> = {
  totp: sa.twoStep.totpHelp,
  email: sa.twoStep.emailHelp,
  backup: sa.twoStep.backupHelp,
};

export function TwoStepScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ providers?: string; current?: string }>();
  const providers = (params.providers ?? 'totp').split(',').filter((p) => p in names);
  const [provider, setProvider] = useState(
    params.current && providers.includes(params.current) ? params.current : providers[0],
  );
  const [code, setCode] = useState('');
  const [trust, setTrust] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const choose = async (p: string) => {
    setProvider(p);
    setCode('');
    setError(undefined);
    // Switching to email asks the site to send a code.
    if (p !== params.current) await db.auth.requestTwoStepCode(p).catch((e) => setError(errorMessage(e)));
  };

  const verify = async () => {
    setBusy(true);
    setError(undefined);
    try {
      await db.auth.loginTwoStep(code.replace(/\s/g, ''), provider, { trustDevice: trust });
      afterLogin();
      router.back();
    } catch (e) {
      setError(errorMessage(e));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const shown = providers.filter((p) => p !== 'backup');
  return (
    <View style={st.screen}>
      <ScreenHeader />
      <KeyboardAwareScrollView
        style={st.flex}
        contentContainerStyle={[st.body, { paddingBottom: insets.bottom + t.space.l }]}
        keyboardShouldPersistTaps="handled"
        bottomOffset={t.space.xxl}
      >
        <View style={st.tile}>
          <Icon name="key" filled color="onHarbour" size={28} />
        </View>
        <Text variant="title1" accessibilityRole="header">
          {sa.twoStep.title}
        </Text>
        <Text variant="subhead" color="ink2">
          {help[provider]}
        </Text>
        {shown.length > 1 && (
          <SegmentedTabs
            value={provider}
            onChange={choose}
            options={shown.map((p) => ({ value: p, label: names[p] }))}
          />
        )}
        {provider === 'backup' ? (
          // Longer than the six digits of the other codes, and shown in groups with spaces.
          <TextField
            label={sa.twoStep.backup}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            autoComplete="off"
            autoFocus
          />
        ) : (
          <CodeInput label={sa.twoStep.code} value={code} onChange={setCode} />
        )}
        {!!error && (
          <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        <View style={st.trust}>
          <View style={st.flex}>
            <Text variant="headline">{sa.twoStep.trust}</Text>
            <Text variant="footnote" color="ink2">
              {sa.twoStep.trustHelp}
            </Text>
          </View>
          <Switch
            value={trust}
            onValueChange={setTrust}
            accessibilityLabel={sa.twoStep.trust}
            trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
          />
        </View>
        <View style={st.flex} />
        <Button title={sa.twoStep.verify} block loading={busy} disabled={code.trim().length < 6} onPress={verify} />
        {providers.includes('backup') && (
          <Button
            variant="plain"
            title={sa.twoStep.other}
            onPress={() => choose(provider === 'backup' ? shown[0] : 'backup')}
          />
        )}
      </KeyboardAwareScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: t.space.xxl, gap: t.space.l },
  tile: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: t.colors.harbour,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trust: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.space.l,
  },
}));
