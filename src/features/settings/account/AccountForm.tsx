import { usePreventRemove, useNavigation } from 'expo-router';
import { openSitePage } from '@/lib/sitePage';
import { type ReactNode, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { markdownToHtml, parseContent } from 'scubatalk-sdk';
import { PostContent } from '@/features/content/PostContent';
import type { SettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Icon,
  type IconName,
  ListGroup,
  Row,
  ScreenHeader,
  Skeleton,
  Text,
  TextField,
} from '@/ui';
import { ss } from '../strings';

/**
 * Sub-page for one account settings form: Save in the header, enabled once something changed. Leaving
 * with unsaved changes asks first. `progress` describes a long save step (a photo upload).
 */
export function AccountFormScreen<T extends object>({
  title,
  intro,
  form,
  progress,
  children,
}: {
  title: string;
  intro: string;
  form: SettingsForm<T>;
  progress?: string;
  children: (value: T) => ReactNode;
}) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { query, value } = form;
  // Discard: stop preventing first, then replay the navigation (dispatching it while still prevented
  // only asks again, seen on Android).
  const [leaving, setLeaving] = useState<Parameters<typeof navigation.dispatch>[0]>();
  usePreventRemove(form.dirty && !form.saving && !leaving, ({ data }) =>
    Alert.alert(ss.discardTitle, ss.discardBody, [
      { text: ss.keepEditing, style: 'cancel' },
      { text: ss.discard, style: 'destructive', onPress: () => setLeaving(data.action) },
    ]),
  );
  useEffect(() => {
    if (leaving) navigation.dispatch(leaving);
  }, [leaving, navigation]);
  return (
    <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        actions={
          value && (
            <Button small title={ss.save} disabled={!form.dirty} loading={form.saving} onPress={() => form.save()} />
          )
        }
      />
      {/* Outside the scroll view so the result of Save is visible however far down the form is. */}
      {(!!progress || !!form.error || form.saved) && (
        <View style={st.status}>
          {progress ? (
            <Banner icon="photo" text={progress} />
          ) : form.error ? (
            <Banner tone="warning" icon="error" text={errorMessage(form.error)} />
          ) : (
            <Banner icon="check" text={ss.saved} />
          )}
        </View>
      )}
      <ScrollView
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.s }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="largeTitle" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="subhead" color="ink2">
          {intro}
        </Text>
        {value ? (
          children(value)
        ) : query.isError ? (
          <EmptyState
            icon="error"
            title={ss.loadFailed}
            text={errorMessage(query.error)}
            action={ss.retry}
            onAction={() => query.refetch()}
          />
        ) : (
          <View style={st.loading}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} height={t.size.touchMin} radius={t.radius.input} />
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Sub-page for account actions that save straight away (two-step, password and email): no header Save. */
export function AccountPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader />
      <ScrollView
        contentContainerStyle={{ padding: t.space.l, paddingBottom: insets.bottom + t.space.xxxl, gap: t.space.s }}
        keyboardShouldPersistTaps="handled"
      >
        <Text variant="largeTitle" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="subhead" color="ink2">
          {intro}
        </Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Label({ text }: { text: string }) {
  const st = useStyles();
  return (
    <Text variant="subhead" weight="700" color="ink2" accessibilityRole="header" style={st.label}>
      {text}
    </Text>
  );
}

/** A row's value on the right ("1.2.0 (17)", "3"). */
export function Value({ text }: { text: string }) {
  return (
    <Text variant="subhead" color="ink2">
      {text}
    </Text>
  );
}

/** The whole row is the switch, so screen readers announce one control with its state. */
export function SwitchRow({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useTheme();
  return (
    <Row
      title={title}
      subtitle={subtitle}
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      trailing={
        <Switch
          value={value}
          onValueChange={onChange}
          trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      }
    />
  );
}

/** A settings page that stays on the website: says so, and shows the external-link mark instead of a chevron. */
export function ExternalRow({ title, icon, path }: { title: string; icon?: IconName; path: string }) {
  return (
    <Row
      title={title}
      subtitle={ss.opensSite}
      icon={icon}
      trailing={<Icon name="external" size={18} color="iconMuted" />}
      onPress={() => openSitePage(`${db.baseUrl}${path}`)}
    />
  );
}

/** Pick one (string value) or several (array value) from a list; check marks show the choice. */
export function Choices({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string | string[];
  onChange: (v: string | string[]) => void;
}) {
  const multi = Array.isArray(value);
  const on = (v: string) => (multi ? value.includes(v) : value === v);
  const pick = (v: string) =>
    onChange(multi ? options.filter((o) => (o.value === v ? !on(v) : on(o.value))).map((o) => o.value) : v);
  return (
    <>
      <Label text={label} />
      <ListGroup>
        {options.map((o) => (
          <Row
            key={o.value}
            title={o.label || o.value}
            a11yExtra={label}
            onPress={() => pick(o.value)}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on(o.value) }}
            trailing={on(o.value) ? <Icon name="check" size={18} color="harbour" /> : undefined}
          />
        ))}
      </ListGroup>
    </>
  );
}

/** Markdown editor for site rich text (signature, "About you") with a live preview as it will appear in posts. */
export function MarkdownField({
  label,
  value,
  lossy,
  onChange,
}: {
  label: string;
  value: string;
  lossy: boolean;
  onChange: (md: string) => void;
}) {
  const st = useStyles();
  return (
    <View style={st.field}>
      {lossy && <Banner tone="warning" icon="error" text={ss.lossy} />}
      <TextField label={label} value={value} onChangeText={onChange} multiline textAlignVertical="top" />
      <Text variant="footnote" color="ink2">
        {ss.markdownHelp}
      </Text>
      {!!value.trim() && (
        <>
          <Label text={ss.preview} />
          <Card>
            <PostContent blocks={parseContent(markdownToHtml(value))} />
          </Card>
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  label: { marginTop: t.space.l, marginBottom: t.space.xs, paddingHorizontal: t.space.xs },
  field: { gap: t.space.s, marginTop: t.space.s },
  status: { paddingHorizontal: t.space.l, paddingBottom: t.space.s },
  loading: { gap: t.space.m, marginTop: t.space.l },
}));
