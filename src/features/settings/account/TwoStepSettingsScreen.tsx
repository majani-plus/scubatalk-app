import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { isScubaTalkError } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Banner, Button, Card, CodeInput, EmptyState, ListGroup, Row, Skeleton, Text, TextField } from '@/ui';
import { ss } from '../strings';
import { AccountPage, Label } from './AccountForm';

type Step =
  | { kind: 'list' }
  | { kind: 'totp'; secret: string; otpauthUrl: string }
  | { kind: 'email' }
  | { kind: 'codes'; codes: string[] };

/**
 * Two-step verification, natively. The site wants the password re-entered before these settings; it's kept in
 * memory while the screen is open (passed to each call, used only if the site asks again) and never stored.
 */
export function TwoStepSettingsScreen() {
  const t = useTheme();
  const st = useStyles();
  const tw = db.account.twoStep;
  // Plain GET, never with the password: a refocus or refetch must not re-post it.
  const query = useQuery({
    queryKey: ['account-form', 'two-step'],
    queryFn: ({ signal }) => tw.status(undefined, { signal }),
    enabled: useIsFocused(),
  });
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'list' });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [note, setNote] = useState<string>();
  const pw = password || undefined;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    setNote(undefined);
    try {
      await fn();
    } catch (e) {
      // The site's password confirmation lapsed: go back to the password step.
      if (isScubaTalkError(e, 'AUTH_REQUIRED')) {
        setStep({ kind: 'list' });
        setError(ss.twoStepPassword);
        void query.refetch();
      } else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const confirmPassword = () =>
    run(async () => {
      await tw.confirmPassword(password);
      const r = await query.refetch();
      if (r.error && isScubaTalkError(r.error, 'AUTH_REQUIRED')) throw new Error(ss.passwordWrong);
    });

  const setUp = (id: string) =>
    run(async () => {
      setCode('');
      if (id === 'totp') setStep({ kind: 'totp', ...(await tw.setupTotp(pw)) });
      else {
        await tw.setupEmail(pw); // the site emails a code now
        setStep({ kind: 'email' });
      }
    });

  // A wrong code keeps the same secret on screen; only the code is cleared.
  const verify = (kind: 'totp' | 'email') =>
    run(async () => {
      try {
        const { backupCodes } = await (kind === 'totp' ? tw.enableTotp(code) : tw.enableEmail(code));
        setStep(backupCodes.length ? { kind: 'codes', codes: backupCodes } : { kind: 'list' });
        void query.refetch();
      } finally {
        setCode('');
      }
      setNote(ss.twoStepOn);
    });

  const turnOff = (id: string, title: string) =>
    Alert.alert(ss.turnOffConfirm(title), ss.turnOffText, [
      { text: ss.cancel, style: 'cancel' },
      {
        text: ss.turnOff,
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await tw.disable(id, pw);
            await query.refetch();
          }),
      },
    ]);

  const showCodes = () => run(async () => setStep({ kind: 'codes', codes: await tw.backupCodes(pw) }));

  const copy = async (text: string) => {
    await Clipboard.setStringAsync(text);
    setNote(ss.copied);
  };

  const openAuthenticator = (url: string) => Linking.openURL(url).catch(() => setError(ss.noAuthenticator));

  const back = () => {
    setStep({ kind: 'list' });
    setError(undefined);
  };

  const needsPassword = !!query.error && isScubaTalkError(query.error, 'AUTH_REQUIRED');

  let body;
  if (step.kind === 'totp' || step.kind === 'email') {
    body = (
      <View style={st.section}>
        <Text variant="body">{step.kind === 'totp' ? ss.totpSteps : ss.emailSent}</Text>
        {step.kind === 'totp' && (
          <Card>
            <Text variant="footnote" weight="600" color="ink2">
              {ss.setupKey}
            </Text>
            <Text
              variant="title3"
              tabular
              selectable
              accessibilityLabel={`${ss.setupKey}, ${step.secret.split('').join(' ')}`}
            >
              {step.secret.replace(/(.{4})/g, '$1 ').trim()}
            </Text>
            <View style={st.buttons}>
              <Button small variant="tonal" title={ss.copy} onPress={() => copy(step.secret)} />
              <Button
                small
                variant="tonal"
                title={ss.openAuthenticator}
                onPress={() => openAuthenticator(step.otpauthUrl)}
              />
            </View>
          </Card>
        )}
        <CodeInput label={ss.code} value={code} onChange={setCode} />
        <Button
          variant="navy"
          block
          title={ss.confirm}
          disabled={code.length < 6}
          loading={busy}
          onPress={() => verify(step.kind as 'totp' | 'email')}
        />
        <Button variant="plain" title={ss.cancel} onPress={back} />
      </View>
    );
  } else if (step.kind === 'codes') {
    body = (
      <View style={st.section}>
        <Label text={ss.backupCodes} />
        <Banner tone="warning" icon="key" text={ss.backupWarning} />
        <Card>
          {step.codes.map((c) => (
            <Text key={c} variant="title3" tabular selectable>
              {c}
            </Text>
          ))}
        </Card>
        <Button variant="tonal" block title={ss.copyAll} onPress={() => copy(step.codes.join('\n'))} />
        <Button variant="navy" block title={ss.done} onPress={back} />
      </View>
    );
  } else if (needsPassword) {
    body = (
      <View style={st.section}>
        <Text variant="body">{ss.twoStepPassword}</Text>
        <TextField
          label={ss.currentPassword}
          value={password}
          onChangeText={setPassword}
          secret
          autoComplete="current-password"
          textContentType="password"
          onSubmitEditing={() => password && confirmPassword()}
        />
        <Button
          variant="navy"
          block
          title={ss.continue}
          disabled={!password}
          loading={busy}
          onPress={confirmPassword}
        />
      </View>
    );
  } else if (query.data) {
    body = (
      <ListGroup style={{ marginTop: t.space.l }}>
        {query.data.map((m) => {
          const title = m.title || m.id;
          const action =
            m.id === 'backup'
              ? m.enabled && { title: ss.showCodes, onPress: showCodes }
              : m.enabled
                ? { title: ss.turnOff, onPress: () => turnOff(m.id, title) }
                : { title: ss.setUp, onPress: () => setUp(m.id) };
          return (
            <Row
              key={m.id}
              title={title}
              subtitle={[m.enabled ? ss.on : ss.off, m.description].filter(Boolean).join(' · ')}
              trailing={
                action && <Button small variant="tonal" title={action.title} disabled={busy} onPress={action.onPress} />
              }
            />
          );
        })}
      </ListGroup>
    );
  } else if (query.isError) {
    body = (
      <EmptyState
        icon="error"
        title={ss.loadFailed}
        text={errorMessage(query.error)}
        action={ss.retry}
        onAction={() => query.refetch()}
      />
    );
  } else {
    body = (
      <View style={st.section}>
        {[0, 1].map((i) => (
          <Skeleton key={i} height={t.size.touchMin} radius={t.radius.input} />
        ))}
      </View>
    );
  }

  return (
    <AccountPage title={ss.twoStep} intro={ss.twoStepIntro}>
      {!!error && <Banner tone="warning" icon="error" text={error} />}
      {!!note && <Banner icon="check" text={note} />}
      {body}
    </AccountPage>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.space.m, marginTop: t.space.l },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s, marginTop: t.space.s },
}));
