import { type ReactNode, type Ref, useEffect, useEffectEvent, useImperativeHandle, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { makeStyles, useTheme } from '@/theme';
import { ease, Icon, ms } from '@/ui';
import { release, ridingTop, type SheetGeo, sheetTop, snapTop } from './sheet';
import { cs } from './strings';

export type SheetApi = { close: () => void };

/** Close with the keyboard up: the keyboard sets the pace (`ridingTop`); this slide only backs it up. */
const KEYBOARD_CLOSE_MS = 400;

/**
 * The composer as a sheet over the screen it came from (the route is a transparentModal, or `inline`:
 * drawn by the screen itself, so the thread above a half-height reply still scrolls). Replies open
 * at half height so the thread stays in view; drag the handle (or tap it) to go full screen, drag down
 * to close. Closing keeps the draft: it's saved on every keystroke. `half={false}` opens full and
 * only offers full or closed (new thread, new message, edit).
 *
 * Keyboard: the sheet's bottom padding follows the keyboard frame by frame, so its content (header,
 * input, toolbar) is laid out in the space above the keyboard, in normal flex flow. Nothing inside
 * needs its own keyboard handling. Every animated style reads its shared values directly: a value
 * read only inside a nested helper isn't tracked, and the style stops following it (build 12's
 * half sheet ignored the keyboard and sat behind it).
 */
export function ComposerSheet({
  half: canHalf,
  inline = false,
  locked,
  onClosed,
  header,
  apiRef,
  children,
}: {
  half: boolean;
  /** Lets the screen behind close the sheet the same way Cancel does (inline: a tap on the thread). */
  apiRef?: Ref<SheetApi>;
  /** Over the screen's own content: at half height the scrim lets touches through, Android back closes it. */
  inline?: boolean;
  /** The sheet has slid away: pop the route, or unmount it. */
  onClosed: () => void;
  /** A send is in flight: close requests are ignored (the send closes the screen itself). */
  locked: boolean;
  /** The sheet's top bar: dragging it moves the sheet, like the handle. */
  header: (s: SheetApi) => ReactNode;
  children: ReactNode;
}) {
  const t = useTheme();
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const kb = useReanimatedKeyboardAnimation();
  const gap = t.space.s;
  const topInset = insets.top;
  const bottomInset = insets.bottom;

  /** The area the sheet lives in, measured (the window until the first layout). */
  const area = useSharedValue(winH);
  const half = useSharedValue(canHalf);
  /** Offset of the top edge from its snap: off screen at first, 0 at rest, follows the finger while dragging. */
  const drag = useSharedValue(winH);
  const start = useSharedValue(0);
  const [expanded, setExpanded] = useState(!canHalf);

  useEffect(() => {
    drag.set(withTiming(0, { duration: ms.sheetOpen, easing: ease.sheet }));
  }, [drag]);

  const geo = (): SheetGeo => {
    'worklet';
    return { winH: area.get(), topInset, kb: -kb.height.get(), gap };
  };
  const topNow = () => {
    'worklet';
    return sheetTop(geo(), half.get(), drag.get());
  };
  /** Glide to full or half from wherever the edge is (`from`), rebasing the offset so it doesn't jump. */
  const settle = (h: boolean, from: number) => {
    'worklet';
    half.set(h);
    drag.set(from - snapTop(h, geo()));
    drag.set(withTiming(0, { duration: ms.sheetOpen, easing: ease.sheet }));
  };
  // Closing runs on JS, like ui/BottomSheet: slide down, then pop on a timer (no worklet→JS callback), once.
  const closing = useSharedValue(false);
  const closeTop = useSharedValue(0);
  const closeKb = useSharedValue(0);
  const close = () => {
    if (locked) return settle(half.get(), topNow());
    if (closing.get()) return;
    closing.set(true);
    // The keyboard goes down from the start of the close. With it up, the sheet rides down on it, frame by
    // frame (`ridingTop`), so they leave together; the slide below is the fallback should it not move.
    const k0 = -kb.height.get();
    const kbUp = k0 > 1;
    if (kbUp) {
      closeTop.set(topNow());
      closeKb.set(k0);
    }
    const dur = kbUp ? KEYBOARD_CLOSE_MS : ms.sheetClose;
    Keyboard.dismiss();
    drag.set(
      withTiming(area.get() - snapTop(half.get(), { ...geo(), kb: 0 }), {
        duration: dur,
        easing: kbUp ? ease.inOut : ease.out,
      }),
    );
    setTimeout(onClosed, dur);
  };

  const pan = usePanGesture({
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      start.set(drag.get());
    },
    onUpdate: (e) => {
      'worklet';
      drag.set(start.get() + e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      const top = topNow();
      const to = release(top, e.velocityY, geo(), canHalf);
      if (to === 'close') return scheduleOnRN(close);
      settle(to === 'half', top);
      scheduleOnRN(setExpanded, to === 'full');
    },
  });

  const sheetStyle = useAnimatedStyle(() => {
    const k = -kb.height.get();
    const g = { winH: area.get(), topInset, kb: k, gap };
    // Above the keyboard when it's up, above the home indicator / nav bar when it's down.
    const top = Math.max(sheetTop(g, half.get(), drag.get()), ridingTop(g.winH, closeTop.get(), closeKb.get(), k));
    return { top, paddingBottom: Math.max(bottomInset, k) };
  });
  // The scrim follows the sheet: clear off screen, light at half (the thread stays readable), full at full.
  const scrimStyle = useAnimatedStyle(() => {
    const g = { winH: area.get(), topInset, kb: -kb.height.get(), gap };
    const fullTop = snapTop(false, g);
    const top = Math.max(sheetTop(g, half.get(), drag.get()), ridingTop(g.winH, closeTop.get(), closeKb.get(), g.kb));
    return { opacity: Math.min(1, Math.max(0, (g.winH - top) / Math.max(1, g.winH - fullTop))) };
  });

  // A route gets Android back from the navigator; inline, the sheet takes it.
  const onBack = useEffectEvent(() => {
    close();
    return true;
  });
  useEffect(() => {
    if (!inline) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack());
    return () => sub.remove();
  }, [inline]);

  // Inline at half height the thread above still scrolls (its taps close the sheet: the screen does that,
  // see ThreadScreen); full, the scrim closes as usual.
  const passThrough = inline && canHalf && !expanded;
  const api: SheetApi = { close };
  useImperativeHandle(apiRef, () => api);
  return (
    <View style={sty.root} pointerEvents="box-none" onLayout={(e) => area.set(e.nativeEvent.layout.height)}>
      <Animated.View
        pointerEvents={passThrough ? 'none' : 'auto'}
        style={[StyleSheet.absoluteFill, sty.scrim, scrimStyle]}
      >
        {/* Cancel and the handle are the accessible ways out; this is the tap-outside shortcut. */}
        <Pressable style={sty.flex} onPress={() => close()} accessible={false} importantForAccessibility="no" />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal={!passThrough}
        onAccessibilityEscape={() => close()}
        style={[sty.sheet, sheetStyle]}
      >
        <GestureDetector gesture={pan}>
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={canHalf ? (expanded ? cs.shrink : cs.expand) : cs.close}
              onPress={() => {
                if (!canHalf) return close();
                settle(expanded, topNow());
                setExpanded(!expanded);
              }}
              style={sty.handleRow}
            >
              <View style={sty.grabber} />
              {canHalf && (
                <View style={sty.expandIcon}>
                  <Icon name={expanded ? 'collapse' : 'expand'} size={16} color="ink3" />
                </View>
              )}
            </Pressable>
            {header(api)}
          </View>
        </GestureDetector>
        <View style={sty.flex}>{children}</View>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrim: { backgroundColor: t.colors.scrim },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    overflow: 'hidden',
    ...t.elevation.card,
  },
  handleRow: { height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' },
  grabber: { width: 36, height: 5, borderRadius: 3, backgroundColor: t.colors.fillStrong },
  expandIcon: { position: 'absolute', right: t.space.l },
}));
