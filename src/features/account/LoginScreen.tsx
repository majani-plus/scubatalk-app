import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, type TextInputInstance, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { sa } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Button, Icon, IconButton, Text, TextField } from '@/ui';
import { afterLogin, openForgotPassword, openTerms, signUpLinkEnabled } from './auth';

const symbol = require('@/../assets/splash/symbol.png');

export function LoginScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (!login.trim() || !password) return setError(sa.login.required);
    setBusy(true);
    setError(undefined);
    try {
      const r = await db.auth.login(login.trim(), password);
      setPassword('');
      if (r.status === 'two-step') {
        router.replace({
          pathname: '/two-step',
          params: { providers: r.providers.join(','), current: r.current ?? '' },
        });
        return;
      }
      afterLogin();
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    // Keeps the focused field above the keyboard: at large text sizes the password field starts under it.
    <KeyboardAwareScrollView
      style={st.screen}
      contentContainerStyle={st.grow}
      keyboardShouldPersistTaps="handled"
      bounces={false}
      bottomOffset={t.space.xxl}
    >
      <View style={[st.hero, { paddingTop: insets.top + t.space.s }]}>
        <IconButton
          icon="back"
          label="Close"
          tone="none"
          color="onNavy"
          onPress={() => router.back()}
          style={st.close}
        />
        <Image source={symbol} style={st.symbol} accessibilityIgnoresInvertColors />
        <Text variant="title1" color="onNavy" accessibilityRole="header">
          {sa.login.title}
        </Text>
      </View>
      <View style={[st.sheet, { paddingBottom: insets.bottom + t.space.xxl }]}>
        <TextField
          label={sa.login.username}
          testID="login-username"
          value={login}
          onChangeText={setLogin}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <TextField
          label={sa.login.password}
          testID="login-password"
          ref={passwordRef}
          value={password}
          onChangeText={setPassword}
          secret
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={error}
        />
        <Button small variant="plain" title={sa.login.forgot} onPress={openForgotPassword} style={st.forgot} />
        <Button title={sa.login.submit} block loading={busy} onPress={submit} />
        <View style={st.note}>
          <Icon name="lock" size={14} color="ink2" />
          <Text variant="footnote" color="ink2" style={st.flex}>
            {sa.login.privacy}
          </Text>
        </View>
        <Text variant="footnote" color="ink2">
          {sa.login.terms}{' '}
          <Text variant="footnote" color="link" weight="600" onPress={openTerms} accessibilityRole="link">
            {sa.login.termsLink}
          </Text>
        </Text>
        {signUpLinkEnabled && (
          <>
            <Text variant="footnote" color="ink3" align="center" style={st.newHere}>
              {sa.login.newHere}
            </Text>
            <Button
              variant="tonal"
              block
              icon="external"
              title={sa.login.create}
              onPress={() => router.push({ pathname: '/web', params: { purpose: 'signup' } })}
            />
          </>
        )}
      </View>
    </KeyboardAwareScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.navy },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  hero: { backgroundColor: t.colors.navy, paddingHorizontal: t.space.xxl, paddingBottom: t.space.xxxl, gap: t.space.l },
  close: { marginLeft: -t.space.m },
  symbol: { width: 40, height: 40, resizeMode: 'contain' },
  sheet: {
    flexGrow: 1,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    padding: t.space.xxl,
    gap: t.space.l,
  },
  forgot: { alignSelf: 'flex-end', marginTop: -t.space.s },
  note: { flexDirection: 'row', gap: t.space.s, alignItems: 'flex-start' },
  newHere: { marginTop: t.space.s },
}));
