import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { makeStyles } from '@/theme';
import { Banner, Button, Text, TextField } from '@/ui';
import { ss } from '../strings';
import { AccountPage, Label } from './AccountForm';
import { passwordStrength } from './password';

type Section = 'password' | 'email' | 'confirm';
type Msg = { section: Section; tone: 'navy' | 'warning'; text: string };

/** Change password and change email. Passwords live in component state only and are cleared on success. */
export function SecurityScreen() {
  const st = useStyles();
  const status = useQuery({
    queryKey: ['account-form', 'confirmation'],
    queryFn: ({ signal }) => db.account.confirmationStatus({ signal }),
    enabled: useIsFocused(),
  });
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [email, setEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [busy, setBusy] = useState<Section>();
  const [msg, setMsg] = useState<Msg>();

  const run = async (section: Section, fn: () => Promise<string>) => {
    setBusy(section);
    setMsg(undefined);
    try {
      setMsg({ section, tone: 'navy', text: await fn() });
    } catch (e) {
      setMsg({ section, tone: 'warning', text: errorMessage(e) });
    } finally {
      setBusy(undefined);
    }
  };

  const changePassword = () => {
    if (next !== again) return setMsg({ section: 'password', tone: 'warning', text: ss.passwordMismatch });
    return run('password', async () => {
      await db.account.changePassword(current, next);
      setCurrent('');
      setNext('');
      setAgain('');
      return ss.passwordChanged;
    });
  };

  const changeEmail = () =>
    run('email', async () => {
      const { confirmationRequired } = await db.account.changeEmail(email.trim(), emailPassword);
      setEmail('');
      setEmailPassword('');
      void status.refetch();
      return confirmationRequired ? ss.emailChanged : ss.emailChangedNoConfirm;
    });

  const resend = () =>
    run('confirm', async () => {
      await db.account.resendConfirmation();
      void status.refetch();
      return ss.resent;
    });

  const message = (section: Section) =>
    msg?.section === section && (
      <Banner tone={msg.tone} icon={msg.tone === 'warning' ? 'error' : 'check'} text={msg.text} />
    );

  return (
    <AccountPage title={ss.security} intro={ss.securityIntro}>
      {status.data?.pending && (
        <View style={st.section}>
          <Banner
            tone="warning"
            icon="messages"
            text={ss.awaitingConfirm(status.data.sentTo)}
            action={busy === 'confirm' ? undefined : ss.resend}
            onAction={resend}
          />
        </View>
      )}
      {message('confirm')}

      <Label text={ss.changePassword} />
      <View style={st.section}>
        <TextField
          label={ss.currentPassword}
          value={current}
          onChangeText={setCurrent}
          secret
          autoComplete="current-password"
          textContentType="password"
        />
        <TextField
          label={ss.newPassword}
          value={next}
          onChangeText={setNext}
          secret
          autoComplete="new-password"
          textContentType="newPassword"
        />
        {!!next && (
          <Text variant="footnote" color="ink2">
            {ss.strength[passwordStrength(next)]}
          </Text>
        )}
        <TextField
          label={ss.confirmPassword}
          value={again}
          onChangeText={setAgain}
          secret
          autoComplete="new-password"
          textContentType="newPassword"
          error={again && again !== next ? ss.passwordMismatch : undefined}
        />
        {message('password')}
        <Button
          variant="navy"
          block
          title={ss.changePassword}
          disabled={!current || !next || !again || !!busy}
          loading={busy === 'password'}
          onPress={changePassword}
        />
      </View>

      <Label text={ss.changeEmail} />
      <View style={st.section}>
        <Text variant="footnote" color="ink2">
          {ss.emailNote}
        </Text>
        <TextField
          label={ss.newEmail}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <TextField
          label={ss.currentPassword}
          value={emailPassword}
          onChangeText={setEmailPassword}
          secret
          autoComplete="current-password"
          textContentType="password"
        />
        {message('email')}
        <Button
          variant="navy"
          block
          title={ss.changeEmail}
          disabled={!email.includes('@') || !emailPassword || !!busy}
          loading={busy === 'email'}
          onPress={changeEmail}
        />
      </View>
    </AccountPage>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.m },
}));
