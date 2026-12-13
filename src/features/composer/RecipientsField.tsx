import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useMemberSearch } from '@/features/search/queries';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Chip, Text } from '@/ui';
import { cs } from './strings';

/**
 * "To:" for a new conversation: chosen members as removable chips, then a field that suggests members
 * from the site's autocomplete (2+ characters, debounced so typing doesn't fire a request per key).
 */
export function RecipientsField({
  value,
  onChange,
  autoFocus,
}: {
  value: string[];
  onChange: (names: string[]) => void;
  autoFocus?: boolean;
}) {
  const t = useTheme();
  const st = useStyles();
  const [text, setText] = useState('');
  const [prefix, setPrefix] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setPrefix(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const q = useMemberSearch(prefix);
  const lower = value.map((n) => n.toLowerCase());
  const hits = text.trim().length >= 2 ? (q.data ?? []).filter((m) => !lower.includes(m.name.toLowerCase())) : [];

  const add = (name: string) => {
    if (name && !lower.includes(name.toLowerCase())) onChange([...value, name]);
    setText('');
  };

  return (
    <View style={st.wrap}>
      <View style={st.line}>
        <Text variant="subhead" color="ink2">
          {cs.to}
        </Text>
        {value.map((n) => (
          <Chip
            key={n}
            label={n}
            selected
            removable
            accessibilityLabel={cs.removeRecipient(n)}
            onPress={() => onChange(value.filter((x) => x !== n))}
          />
        ))}
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => add(text.trim())}
          // Moving on to the title commits a typed name, like Mail.
          onBlur={() => text.trim() && add(text.trim())}
          // Backspace on an empty field removes the last recipient, like Mail.
          onKeyPress={(e) => {
            if (e.nativeEvent.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          placeholder={value.length ? '' : cs.recipientsPlaceholder}
          accessibilityLabel={cs.recipientsLabel}
          placeholderTextColor={t.colors.ink3}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus={autoFocus}
          submitBehavior="submit"
          returnKeyType="next"
          style={[t.type.bodyUI, st.input]}
        />
      </View>
      {hits.length > 0 && (
        <View style={st.hits}>
          {hits.slice(0, 6).map((m) => (
            <Pressable
              key={m.id}
              accessibilityRole="button"
              accessibilityLabel={cs.addRecipient(m.name)}
              onPress={() => add(m.name)}
              style={({ pressed }) => [st.hit, pressed && { backgroundColor: t.colors.fill }]}
            >
              <Avatar name={m.name} url={m.avatarUrl} size={t.size.avatarSm} />
              <Text variant="bodyUI" style={st.shrink}>
                {m.name}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.s, borderBottomWidth: 1, borderBottomColor: t.colors.line, paddingBottom: t.space.s },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
  input: { flexGrow: 1, minWidth: 120, minHeight: t.size.touchMin, color: t.colors.ink },
  hits: { borderRadius: t.radius.tile, backgroundColor: t.colors.fill, overflow: 'hidden' },
  hit: { flexDirection: 'row', alignItems: 'center', gap: t.space.m, padding: t.space.m, minHeight: t.size.touchMin },
  shrink: { flexShrink: 1 },
}));
