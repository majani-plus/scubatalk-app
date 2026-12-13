import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useMemberSearch } from '@/features/search/queries';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Text } from '@/ui';
import { type Edit, insertMention, mentionAt, type Sel } from './markdown';
import { cs } from './strings';

/**
 * Member suggestions for the `@word` at the cursor (2+ characters, debounced 300 ms). The site links
 * plain `@name` mentions itself when the post is saved, so the text stays as typed.
 */
export function MentionSuggestions({ text, sel, onPick }: { text: string; sel: Sel; onPick: (e: Edit) => void }) {
  const t = useTheme();
  const st = useStyles();
  const at = mentionAt(text, sel);
  const query = at && at.query.length >= 2 ? at.query : '';
  const [prefix, setPrefix] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setPrefix(query), 300);
    return () => clearTimeout(timer);
  }, [query]);
  const q = useMemberSearch(prefix);
  const hits = query ? (q.data ?? []).slice(0, 5) : [];
  if (!hits.length) return null;
  return (
    <View style={st.list} accessibilityRole="menu">
      {hits.map((m) => (
        <Pressable
          key={m.id}
          accessibilityRole="menuitem"
          accessibilityLabel={cs.mentionMember(m.name)}
          onPress={() => onPick(insertMention(text, sel, m.name))}
          style={({ pressed }) => [st.hit, pressed && { backgroundColor: t.colors.fill }]}
        >
          <Avatar name={m.name} url={m.avatarUrl} size={t.size.avatarSm} />
          <Text variant="bodyUI" numberOfLines={1} style={st.shrink}>
            {m.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  list: { borderTopWidth: 1, borderTopColor: t.colors.line, backgroundColor: t.colors.surface },
  hit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.s,
    minHeight: t.size.touchMin,
  },
  shrink: { flexShrink: 1 },
}));
