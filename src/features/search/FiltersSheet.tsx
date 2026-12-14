import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import type { SearchForm } from 'scubatalk-client';
import { useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Button, Chip, Icon, SheetGrab, Skeleton, Text, TextField } from '@/ui';
import {
  type DatePreset,
  NO_FILTERS,
  parseDay,
  REPLY_STEPS,
  resolveDates,
  type SearchFilters,
  type SearchOrder,
  threadOnly,
} from './filters';
import { useSearchForm } from './queries';
import { ss } from './strings';

const DATES = Object.keys(ss.f.dates) as DatePreset[];
const ORDERS: SearchOrder[] = ['relevance', 'date', 'replies'];

/**
 * The search filters as a bottom sheet: date, content type, order, minimum replies, prefixes and forum. Edits
 * stay in a draft; Apply commits them once (one search). `scope`: inside a thread there are no thread
 * filters; inside a forum the forum is already chosen.
 */
export function FiltersSheet({
  visible,
  value,
  scope,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: SearchFilters;
  scope?: 'forum' | 'thread';
  onApply: (f: SearchFilters) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  // Guests get a 403 for the search form: don't ask, say why those filters are missing.
  const { loggedIn } = useSession();
  const form = useSearchForm(visible && scope !== 'thread' && loggedIn);
  /** The type, prefix and forum filters need the site's form: one note (with a retry) instead of each. */
  const formMissing = scope !== 'thread' && (!loggedIn || form.isError);
  const [draft, setDraft] = useState(value);
  const [dayText, setDayText] = useState(value.date === 'custom' ? (value.newerThan ?? '') : '');
  const [dayError, setDayError] = useState<string>();
  const [forumsOpen, setForumsOpen] = useState(false);
  // Reset the draft each time the sheet opens.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(value);
      setDayText(value.date === 'custom' ? (value.newerThan ?? '') : '');
      setDayError(undefined);
      setForumsOpen(false);
    }
  }
  const set = (patch: Partial<SearchFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const locked = threadOnly(draft);
  // Thread filters only make sense when searching threads (any type or "post").
  const threads = scope !== 'thread' && (!draft.type || draft.type.value === 'post');

  const apply = () => {
    let f = draft;
    if (f.date === 'custom') {
      const day = parseDay(dayText);
      if (!day) return setDayError(ss.f.badDay);
      f = { ...f, newerThan: day };
    }
    onApply(resolveDates(f));
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} detent="medium" padded={false}>
      <SheetGrab>
        <View style={st.bar}>
          <Button small variant="plain" title={ss.f.cancel} onPress={onClose} />
          <Text variant="headline" accessibilityRole="header">
            {ss.f.title}
          </Text>
          <Button
            small
            variant="plain"
            title={ss.f.reset}
            onPress={() => {
              setDraft(NO_FILTERS);
              setDayText('');
              setDayError(undefined);
            }}
          />
        </View>
      </SheetGrab>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <Section title={ss.f.date}>
          <View style={st.chips}>
            {DATES.map((d) => (
              <Chip key={d} label={ss.f.dates[d]} selected={draft.date === d} onPress={() => set({ date: d })} />
            ))}
          </View>
          {draft.date === 'custom' && (
            <TextField
              label={ss.f.customDay}
              placeholder="2024-06-30"
              value={dayText}
              onChangeText={(v) => {
                setDayText(v);
                setDayError(undefined);
              }}
              keyboardType="numbers-and-punctuation"
              autoCorrect={false}
              autoCapitalize="none"
              error={dayError}
            />
          )}
        </Section>

        {formMissing && (
          <View style={st.note}>
            <Text variant="footnote" color="ink2" accessibilityLiveRegion="polite">
              {loggedIn ? ss.f.formError : ss.f.formGuest}
            </Text>
            {loggedIn && <Button small variant="tonal" title={ss.f.retry} onPress={() => void form.refetch()} />}
          </View>
        )}

        {!scope && !formMissing && (
          <Section title={ss.f.type}>
            {form.data ? (
              <View style={st.chips}>
                <Chip
                  label={ss.f.anyType}
                  selected={!draft.type}
                  disabled={locked}
                  onPress={() => set({ type: undefined })}
                />
                {form.data.types.map((x) => (
                  <Chip
                    key={x.value}
                    label={x.label}
                    selected={draft.type?.value === x.value}
                    disabled={locked}
                    accessibilityState={{ selected: draft.type?.value === x.value, disabled: locked }}
                    onPress={() => set({ type: x })}
                  />
                ))}
              </View>
            ) : (
              <FormLoading />
            )}
            {locked && (
              <Text variant="footnote" color="ink2">
                {ss.f.typeLocked}
              </Text>
            )}
          </Section>
        )}

        <Section title={ss.f.order}>
          <View style={st.chips}>
            {ORDERS.filter((o) => o !== 'replies' || threads).map((o) => (
              <Chip key={o} label={ss.f.orders[o]} selected={draft.order === o} onPress={() => set({ order: o })} />
            ))}
          </View>
        </Section>

        {threads && (
          <Section title={ss.f.minReplies}>
            <View style={st.chips}>
              {REPLY_STEPS.map((n) => (
                <Chip
                  key={n}
                  label={ss.f.replies(n)}
                  selected={draft.minReplies === n}
                  onPress={() => set({ minReplies: n })}
                />
              ))}
            </View>
          </Section>
        )}

        {threads && !formMissing && (
          <Section title={ss.f.prefixes}>
            {form.data ? (
              <Prefixes form={form.data} value={draft.prefixes} onChange={(prefixes) => set({ prefixes })} />
            ) : (
              <FormLoading />
            )}
          </Section>
        )}

        {threads && scope !== 'forum' && !formMissing && (
          <Section title={ss.f.forum}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: forumsOpen }}
              accessibilityLabel={`${ss.f.forum}: ${draft.forum?.title ?? ss.f.anyForum}`}
              onPress={() => setForumsOpen((v) => !v)}
              style={({ pressed }) => [st.row, pressed && st.pressed]}
            >
              <Text variant="bodyUI" style={st.flex} numberOfLines={1}>
                {draft.forum?.title ?? ss.f.anyForum}
              </Text>
              <Icon name={forumsOpen ? 'collapse' : 'expand'} size={18} color="iconMuted" />
            </Pressable>
            {forumsOpen &&
              (form.data ? (
                <Forums
                  form={form.data}
                  value={draft.forum?.id}
                  onChange={(forum) => {
                    set({ forum });
                    setForumsOpen(false);
                  }}
                />
              ) : (
                <FormLoading />
              ))}
            {!!draft.forum && (
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: draft.childForums }}
                onPress={() => set({ childForums: !draft.childForums })}
                style={st.row}
              >
                <Text variant="bodyUI" style={st.flex}>
                  {ss.f.childForums}
                </Text>
                <Switch
                  value={draft.childForums}
                  onValueChange={(childForums) => set({ childForums })}
                  trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                />
              </Pressable>
            )}
          </Section>
        )}
      </ScrollView>
      <View style={st.foot}>
        <Button title={ss.f.apply} block onPress={apply} />
      </View>
    </BottomSheet>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const st = useStyles();
  return (
    <View style={st.section}>
      <Text variant="subhead" weight="700" color="ink2" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function FormLoading() {
  return <Skeleton width="70%" height={28} radius={14} />;
}

/** Prefix chips, grouped as the site groups them. Several may be picked. */
function Prefixes({
  form,
  value,
  onChange,
}: {
  form: SearchForm;
  value: SearchFilters['prefixes'];
  onChange: (v: SearchFilters['prefixes']) => void;
}) {
  const st = useStyles();
  const groups = [...new Set(form.prefixes.map((p) => p.group ?? ''))];
  const on = (id: number) => value.some((p) => p.id === id);
  return (
    <>
      {groups.map((g) => (
        <View key={g} style={st.group}>
          {!!g && (
            <Text variant="footnote" color="ink3">
              {g}
            </Text>
          )}
          <View style={st.chips}>
            {form.prefixes
              .filter((p) => (p.group ?? '') === g)
              .map((p) => (
                <Chip
                  key={p.id}
                  label={p.title}
                  selected={on(p.id)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on(p.id) }}
                  onPress={() =>
                    onChange(on(p.id) ? value.filter((x) => x.id !== p.id) : [...value, { id: p.id, title: p.title }])
                  }
                />
              ))}
          </View>
        </View>
      ))}
    </>
  );
}

/** The site's forum list, indented by depth. Top-level entries are categories: headings, not choices. */
function Forums({
  form,
  value,
  onChange,
}: {
  form: SearchForm;
  value?: number;
  onChange: (f: SearchFilters['forum']) => void;
}) {
  const t = useTheme();
  const st = useStyles();
  return (
    <View style={st.list}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ checked: !value }}
        onPress={() => onChange(undefined)}
        style={({ pressed }) => [st.row, pressed && st.pressed]}
      >
        <Text variant="bodyUI" style={st.flex}>
          {ss.f.anyForum}
        </Text>
        {!value && <Icon name="check" size={18} color="harbour" />}
      </Pressable>
      {form.forums.map((f) =>
        f.depth === 0 ? (
          <Text key={f.id} variant="footnote" weight="700" color="ink3" accessibilityRole="header" style={st.cat}>
            {f.title}
          </Text>
        ) : (
          <Pressable
            key={f.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === f.id }}
            onPress={() => onChange({ id: f.id, title: f.title })}
            style={({ pressed }) => [st.row, { paddingLeft: t.space.m * f.depth }, pressed && st.pressed]}
          >
            <Text variant="bodyUI" style={st.flex}>
              {f.title}
            </Text>
            {value === f.id && <Icon name="check" size={18} color="harbour" />}
          </Pressable>
        ),
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.space.s,
    paddingVertical: t.space.s,
  },
  body: { paddingHorizontal: t.space.l, paddingBottom: t.space.xxl, gap: t.space.xl },
  section: { gap: t.space.s },
  group: { gap: t.space.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  list: { gap: t.space.xxs },
  cat: { marginTop: t.space.m, paddingHorizontal: t.space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    minHeight: t.size.touchMin,
    paddingHorizontal: t.space.s,
    borderRadius: t.radius.tile,
  },
  pressed: { backgroundColor: t.colors.fill },
  note: { flexDirection: 'row', alignItems: 'center', gap: t.space.m, flexWrap: 'wrap' },
  foot: { paddingHorizontal: t.space.l, paddingTop: t.space.s },
}));
