import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import type { PreferenceSettings } from 'scubatalk-sdk';
import { su } from '@/features/support/strings';
import { adsChanged, useSupporter } from '@/features/support/support';
import { changed, useSettingsForm } from '@/sdk/account';
import { db } from '@/sdk/client';
import { useTheme } from '@/theme';
import { BottomSheet, Icon, ListGroup, Row, Text } from '@/ui';
import { ss } from '../strings';
import { AccountFormScreen, ExternalRow, Label, SwitchRow } from './AccountForm';

type Prefs = Pick<PreferenceSettings, 'options' | 'alerts' | 'timezone' | 'choices' | 'blockAds'>;
type Alerts = PreferenceSettings['alerts'];
type Choice = PreferenceSettings['choices']['timezones'][number];

/**
 * Only plain on/off options with known labels. The watch options ("Automatically watch content you create…") are
 * two checkboxes under one name on the site, which a single switch can't represent; they stay on the website.
 * So do language (the app reads the site's English pages; another language would break it) and style (site
 * themes; the app has its own appearance setting).
 */
const OPTIONS = Object.keys(ss.prefOptions) as (keyof typeof ss.prefOptions)[];

const alertLabel = (type: string) =>
  ss.alertTypes[type] ?? type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Only the alert and push values the user flipped. */
function alertChanges(next: Alerts, base: Alerts) {
  const out: Record<string, { alert?: boolean; push?: boolean }> = {};
  for (const [type, v] of Object.entries(next)) {
    if (!base[type]) continue;
    const diff = changed(v, base[type]);
    if (Object.keys(diff).length) out[type] = diff;
  }
  return out;
}

export function PreferencesScreen() {
  const t = useTheme();
  // The switch does nothing for members who don't support ScubaBoard.
  const { badge } = useSupporter();
  const form = useSettingsForm<Prefs>(
    'preferences',
    async (signal) => {
      const { options, alerts, timezone, choices, blockAds } = await db.account.preferences.get({ signal });
      return { options, alerts, timezone, choices, blockAds };
    },
    async (changes, current) => {
      const fresh = await db.account.preferences.update({
        timezone: changes.timezone,
        blockAds: changes.blockAds,
        options: changes.options && (changed(changes.options, current.options) as Record<string, boolean>),
        alerts: changes.alerts && alertChanges(changes.alerts, current.alerts),
      });
      if (changes.blockAds !== undefined) adsChanged();
      return {
        options: fresh.options,
        alerts: fresh.alerts,
        timezone: fresh.timezone,
        choices: fresh.choices,
        blockAds: fresh.blockAds,
      };
    },
  );
  return (
    <AccountFormScreen title={ss.preferences} intro={ss.prefsIntro} form={form}>
      {(v) => {
        const options = OPTIONS.filter((k) => k in v.options);
        return (
          <>
            {!!badge && v.blockAds !== undefined && (
              <>
                <Label text={su.yours} />
                <ListGroup>
                  <SwitchRow
                    title={su.hideAds}
                    subtitle={su.hideAdsNote}
                    value={v.blockAds}
                    onChange={(blockAds) => form.set({ blockAds })}
                  />
                </ListGroup>
                <Text variant="footnote" color="ink2">
                  {su.hideAdsWait}
                </Text>
              </>
            )}
            {v.choices.timezones.length > 0 && (
              <TimezoneRows
                value={v.timezone}
                options={v.choices.timezones}
                onChange={(timezone) => form.set({ timezone })}
              />
            )}
            {options.length > 0 && (
              <>
                <Label text={ss.emailSection} />
                <ListGroup>
                  {options.map((k) => (
                    <SwitchRow
                      key={k}
                      title={ss.prefOptions[k]}
                      value={v.options[k]}
                      onChange={(on) => form.set({ options: { ...v.options, [k]: on } })}
                    />
                  ))}
                </ListGroup>
              </>
            )}
            {Object.keys(v.alerts).length > 0 && (
              <>
                <Label text={ss.notifyWhen} />
                <ListGroup>
                  {Object.entries(v.alerts).map(([type, a]) => (
                    <AlertRow
                      key={type}
                      title={alertLabel(type)}
                      value={a}
                      onChange={(next) => form.set({ alerts: { ...v.alerts, [type]: next } })}
                    />
                  ))}
                </ListGroup>
              </>
            )}
            <ListGroup style={{ marginTop: t.space.xxl }}>
              <ExternalRow title={ss.morePrefs} icon="settings" path="/account/preferences" />
            </ListGroup>
          </>
        );
      }}
    </AccountFormScreen>
  );
}

/** This device's IANA time zone, when the platform reports one. */
const deviceTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

/** Time zone (the site's list, 90-odd zones, in a sheet), plus a one-tap match for this device's zone. */
function TimezoneRows({
  value,
  options,
  onChange,
}: {
  value: string;
  options: Choice[];
  onChange: (v: string) => void;
}) {
  const t = useTheme();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const label = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const device = deviceTimeZone();
  const suggest = !!device && device !== value && options.some((o) => o.value === device);
  return (
    <>
      <Label text={ss.timeSection} />
      <ListGroup>
        <Row title={ss.timezone} subtitle={label(value)} chevron onPress={() => setOpen(true)} />
        {suggest && <Row title={ss.useDeviceTimezone} subtitle={label(device)} onPress={() => onChange(device)} />}
      </ListGroup>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <Text variant="headline" accessibilityRole="header" style={{ marginBottom: t.space.s }}>
          {ss.timezone}
        </Text>
        <ScrollView style={{ maxHeight: height * 0.6 }}>
          {options.map((o) => (
            <Row
              key={o.value}
              title={o.label}
              onPress={() => {
                onChange(o.value);
                setOpen(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.value === value }}
              trailing={o.value === value ? <Icon name="check" size={18} color="harbour" /> : undefined}
            />
          ))}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

/** One alert type with two labelled switches; each switch names its type for screen readers. */
function AlertRow({
  title,
  value,
  onChange,
}: {
  title: string;
  value: { alert: boolean; push: boolean };
  onChange: (v: { alert: boolean; push: boolean }) => void;
}) {
  const t = useTheme();
  return (
    <View style={[styles.row, { padding: t.space.l, gap: t.space.m, minHeight: t.size.touchMin }]}>
      <Text variant="headline" weight="500" style={styles.flex}>
        {title}
      </Text>
      {(['alert', 'push'] as const).map((kind) => (
        <View key={kind} style={[styles.toggle, { gap: t.space.xs }]}>
          <Text variant="caption" color="ink2" importantForAccessibility="no" accessibilityElementsHidden>
            {kind === 'alert' ? ss.alert : ss.push}
          </Text>
          <Switch
            value={value[kind]}
            onValueChange={(on) => onChange({ ...value, [kind]: on })}
            hitSlop={t.space.s}
            accessibilityLabel={`${title}, ${kind === 'alert' ? ss.alert : ss.push}`}
            trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  toggle: { alignItems: 'center' },
});
