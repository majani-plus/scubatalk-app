import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Text } from '@/ui';
import { st as s } from '@/strings';
import { ReactionIcon, reactionChoices } from './ReactionIcon';

export { reactionChoices };

type Props = { visible: boolean; mine?: number | null; onPick: (id: number) => void; onClose: () => void };

/** Reaction sheet with the site's own icons. Your current one has a ring; picking it again removes it. */
export function ReactionPicker({ visible, mine, onPick, onClose }: Props) {
  const t = useTheme();
  const sty = useStyles();
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text variant="title3" accessibilityRole="header" style={sty.title}>
        {s.thread.react}
      </Text>
      <View style={sty.row} accessibilityRole="menu">
        {reactionChoices().map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="menuitem"
            accessibilityLabel={mine === r.id ? `${r.title}, selected. Double tap to remove` : r.title}
            accessibilityState={{ selected: mine === r.id }}
            onPress={() => {
              void Haptics.selectionAsync();
              onPick(r.id);
            }}
            style={({ pressed }) => [
              sty.item,
              mine === r.id && { borderColor: r.color },
              pressed && { backgroundColor: t.colors.fill },
            ]}
          >
            <ReactionIcon id={r.id} size={40} />
            <Text variant="caption" weight="600" color="ink2" numberOfLines={1}>
              {r.title}
            </Text>
          </Pressable>
        ))}
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  title: { marginBottom: t.space.s, paddingHorizontal: t.space.s },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: t.space.s },
  item: {
    width: '24%',
    alignItems: 'center',
    gap: 4,
    paddingVertical: t.space.s,
    borderRadius: 16,
    minHeight: t.size.touchMin,
    borderWidth: 2,
    borderColor: 'transparent',
  },
}));
