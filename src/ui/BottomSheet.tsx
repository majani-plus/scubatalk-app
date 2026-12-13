import { type ReactNode, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { makeStyles } from '@/theme';
import { ease, ms } from './motion';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Runs once the sheet has finished closing and the modal is gone (present share sheets, navigate). */
  onClosed?: () => void;
  children: ReactNode;
};

/**
 * Bottom sheet over a fading scrim. The scrim fades, the sheet slides up (fade only under Reduce Motion).
 * Closes on scrim tap and Android back.
 */
export function BottomSheet({ visible, onClose, onClosed, children }: Props) {
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { height: winH } = useWindowDimensions();
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const p = useSharedValue(0);
  const sheetH = useSharedValue(winH);

  useEffect(() => {
    if (!mounted) return;
    // ReduceMotion.Never: Reduce Motion is handled below (fade instead of slide), the fade itself stays.
    if (visible) {
      p.set(withTiming(1, { duration: ms.sheetOpen, easing: ease.sheet, reduceMotion: ReduceMotion.Never }));
      return;
    }
    // Exits ease out too (faster than the open): the sheet leaves at once instead of lingering.
    p.set(withTiming(0, { duration: ms.sheetClose, easing: ease.out, reduceMotion: ReduceMotion.Never }));
    // A timer rather than an animation callback: no worklet→JS hop to get right.
    const id = setTimeout(() => {
      setMounted(false);
      // iOS reports the real dismissal via onDismiss; Android hides with the commit, so wait a frame.
      if (Platform.OS !== 'ios') requestAnimationFrame(() => onClosed?.());
    }, ms.sheetClose);
    return () => clearTimeout(id);
    // onClosed is read when the close finishes; re-running on its identity would restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted, p]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: p.get() }));
  const sheetStyle = useAnimatedStyle(() =>
    reduce ? { opacity: p.get() } : { transform: [{ translateY: (1 - p.get()) * sheetH.get() }] },
  );

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onDismiss={Platform.OS === 'ios' ? onClosed : undefined}
    >
      <View style={sty.root}>
        <Animated.View style={[StyleSheet.absoluteFill, sty.scrim, scrimStyle]}>
          <Pressable style={sty.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          onLayout={(e) => {
            sheetH.set(e.nativeEvent.layout.height);
          }}
          style={[sty.sheet, { paddingBottom: insets.bottom + 12 }, sheetStyle]}
        >
          <View style={sty.grabber} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: t.colors.scrim },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    paddingHorizontal: t.space.l,
    paddingTop: t.space.s,
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: t.colors.fillStrong,
    marginBottom: t.space.s,
  },
}));
