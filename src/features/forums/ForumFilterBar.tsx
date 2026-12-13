import { useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import type { ForumFilters } from 'scubatalk-client';
import { makeStyles } from '@/theme';
import { BottomSheet, Chip, Icon, Text } from '@/ui';

const sorts: { order: NonNullable<ForumFilters['order']>; label: string }[] = [
  { order: 'last_post_date', label: 'Latest activity' },
  { order: 'post_date', label: 'Newest threads' },
  { order: 'reply_count', label: 'Most replies' },
  { order: 'view_count', label: 'Most views' },
  { order: 'first_post_reaction_score', label: 'Most reactions' },
  { order: 'title', label: 'Title A–Z' },
];

/** Sort chip (opens a sheet) and quick filters: Questions, Polls, Last 30 days. */
export function ForumFilterBar({ value, onChange }: { value: ForumFilters; onChange: (f: ForumFilters) => void }) {
  const sty = useStyles();
  const [open, setOpen] = useState(false);
  const sort = sorts.find((s) => s.order === (value.order ?? 'last_post_date')) ?? sorts[0];
  const toggle = (patch: ForumFilters, on: boolean) => {
    const next = { ...value };
    for (const k of Object.keys(patch) as (keyof ForumFilters)[]) {
      if (on) delete next[k];
      else (next as Record<string, unknown>)[k] = patch[k];
    }
    onChange(next);
  };
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={sty.row} style={sty.bleed}>
        <Chip
          label={sort.label}
          strong
          icon="sort"
          onPress={() => setOpen(true)}
          accessibilityHint="Changes the sort order"
        />
        <Chip
          label="Questions"
          selected={value.threadType === 'question'}
          onPress={() => toggle({ threadType: 'question' }, value.threadType === 'question')}
        />
        <Chip
          label="Polls"
          selected={value.threadType === 'poll'}
          onPress={() => toggle({ threadType: 'poll' }, value.threadType === 'poll')}
        />
        <Chip
          label="Last 30 days"
          selected={value.lastDays === 30}
          onPress={() => toggle({ lastDays: 30 }, value.lastDays === 30)}
        />
      </ScrollView>
      <BottomSheet visible={open} onClose={() => setOpen(false)}>
        <Text variant="title3" accessibilityRole="header" style={sty.title}>
          Sort threads
        </Text>
        {sorts.map((s) => (
          <Pressable
            key={s.order}
            accessibilityRole="radio"
            accessibilityState={{ checked: s.order === sort.order }}
            onPress={() => {
              onChange({ ...value, order: s.order === 'last_post_date' ? undefined : s.order });
              setOpen(false);
            }}
            style={({ pressed }) => [sty.item, pressed && sty.pressed]}
          >
            <Text variant="bodyUI" style={sty.flex}>
              {s.label}
            </Text>
            {s.order === sort.order && <Icon name="check" color="link" />}
          </Pressable>
        ))}
      </BottomSheet>
    </>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  bleed: { marginHorizontal: -t.space.l, marginTop: t.space.s },
  row: { gap: t.space.s, paddingHorizontal: t.space.l, paddingVertical: t.space.xs },
  title: { marginBottom: t.space.s, paddingHorizontal: t.space.s },
  item: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: t.space.s, borderRadius: 14 },
  pressed: { backgroundColor: t.colors.fill },
}));
