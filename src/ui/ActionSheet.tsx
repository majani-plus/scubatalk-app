import { useRef } from 'react';
import { Pressable } from 'react-native';
import { makeStyles } from '@/theme';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type SheetAction = { icon: IconName; label: string; destructive?: boolean; run: () => void | Promise<void> };

/**
 * A list of actions in a bottom sheet, plus Cancel. The chosen action runs once the sheet is gone:
 * alerts, share sheets and navigation from inside a closing modal get torn down with it.
 */
export function ActionSheet({
  visible,
  actions,
  cancel,
  onClose,
}: {
  visible: boolean;
  actions: SheetAction[];
  cancel: string;
  onClose: () => void;
}) {
  const st = useStyles();
  const pending = useRef<SheetAction['run'] | null>(null);
  const runPending = () => {
    const run = pending.current;
    pending.current = null;
    void run?.();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose} onClosed={runPending}>
      {actions.map((x) => (
        <Pressable
          key={x.label}
          accessibilityRole="button"
          onPress={() => {
            pending.current = x.run;
            onClose();
          }}
          style={({ pressed }) => [st.item, pressed && st.pressed]}
        >
          <Icon name={x.icon} color={x.destructive ? 'actionText' : 'ink'} />
          <Text variant="bodyUI" color={x.destructive ? 'actionText' : 'ink'}>
            {x.label}
          </Text>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={onClose}
        style={({ pressed }) => [st.item, st.cancel, pressed && st.pressed]}
      >
        <Text variant="headline" color="link">
          {cancel}
        </Text>
      </Pressable>
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: 52,
    paddingHorizontal: t.space.s,
    borderRadius: 14,
  },
  cancel: { justifyContent: 'center', marginTop: t.space.xs },
  pressed: { backgroundColor: t.colors.fill },
}));
