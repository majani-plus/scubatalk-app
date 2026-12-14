import { useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { useCanWrite } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Button, Text, TextField, useSheetClose } from '@/ui';
import { hidePost } from './filters';
import { ss } from './strings';

export function ReportScreen() {
  const t = useTheme();
  const sty = useStyles();
  const close = useSheetClose();
  // `post` reports a post; `member` reports a member (profile spam, abusive messages).
  const params = useLocalSearchParams<{ post?: string; member?: string }>();
  const postId = params.post ? idParam(params.post) : 0;
  const memberId = postId ? 0 : idParam(params.member);
  const [reason, setReason] = useState('');
  const [email, setEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // An account that can't post yet can't report on the site either: the report goes to us by email.
  const write = useCanWrite();
  const toSite = db.loggedIn && write.ok;

  const send = async () => {
    if (!reason.trim()) return setError(ss.needReason);
    setBusy(true);
    setError(undefined);
    if (postId) hidePost(postId);
    try {
      if (toSite) await (postId ? db.posts.report(postId, reason.trim()) : db.members.report(memberId, reason.trim()));
      if (email || !toSite) {
        const what = postId ? `Post: ${db.baseUrl}/posts/${postId}/` : `Member: ${db.baseUrl}/members/${memberId}/`;
        const body = `${what}\n\n${reason.trim()}`;
        await Linking.openURL(
          `mailto:hello@scubatalk.app?subject=${encodeURIComponent('ScubaTalk report')}&body=${encodeURIComponent(body)}`,
        );
      }
      close();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={sty.body} keyboardShouldPersistTaps="handled">
      <Text variant="title2" accessibilityRole="header">
        {postId ? ss.reportTitle : ss.reportMemberTitle}
      </Text>
      <Text variant="subhead" color="ink2">
        {postId ? ss.reportHelp : ss.reportMemberHelp}
      </Text>
      <TextField
        label={ss.reason}
        placeholder={ss.reasonPlaceholder}
        value={reason}
        onChangeText={setReason}
        multiline
        error={error}
        autoFocus
      />
      {toSite && (
        <View style={sty.row}>
          <Text variant="bodyUI" style={sty.flex}>
            {ss.alsoEmail}
          </Text>
          <Switch
            value={email}
            onValueChange={setEmail}
            accessibilityLabel={ss.alsoEmail}
            trackColor={{ true: t.colors.harbour }}
          />
        </View>
      )}
      <Button title={ss.send} block loading={busy} onPress={send} />
      <Button variant="plain" title={ss.cancel} onPress={() => close()} />
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { padding: t.space.xxl, gap: t.space.l },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
}));
