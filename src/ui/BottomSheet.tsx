import { router, useFocusEffect } from 'expo-router';
import { createContext, type ReactNode, use, useCallback, useEffect, useEffectEvent, useState } from 'react';
import { BackHandler, Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  useExclusiveGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { makeStyles, useTheme } from '@/theme';
import { ease, ms } from './motion';
import { sheetRelease } from './sheetDrag';

/** Where a sheet opens: `content` is as tall as its content, `medium` about 60% of the screen. */
export type SheetDetent = 'content' | 'medium';

type SheetOptions = {
  /** Where it opens. Both are short: drag up (if `expandable`) for full height. */
  detent?: SheetDetent;
  /** Drag up to full height. Default: yes for `medium` and route sheets, no for content-height menus. */
  expandable?: boolean;
  /** Side padding for plain content (default). Screens with their own bars and padding pass `false`. */
  padded?: boolean;
  children: ReactNode;
};

type Props = SheetOptions & {
  visible: boolean;
  onClose: () => void;
  /** Runs once the sheet has finished closing and the modal is gone (present share sheets, navigate). */
  onClosed?: () => void;
};

/**
 * The app's one sheet: slides up over a fading scrim (fades under Reduce Motion), rounded top, grabber.
 * Opens short; drag the grabber (or a `SheetGrab` header) up to full height, down to shrink or close.
 * Also closes on scrim tap, Android back and the screen reader's escape gesture. Full height stops
 * below the status bar; the sheet pads for the home indicator and rides above the keyboard, so its
 * content needs no keyboard or safe-area handling of its own (long content: a ScrollView).
 */
export function BottomSheet({ visible, onClose, onClosed, ...sheet }: Props) {
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const sty = useStyles();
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
      {/* Gestures inside an RN Modal need their own root view on Android. */}
      <GestureHandlerRootView style={sty.flex}>
        <SheetSurface
          visible={visible}
          onClose={onClose}
          onHidden={() => {
            setMounted(false);
            // iOS reports the real dismissal via onDismiss; Android hides with the commit, so wait a frame.
            if (Platform.OS !== 'ios') requestAnimationFrame(() => onClosed?.());
          }}
          {...sheet}
        />
      </GestureHandlerRootView>
    </Modal>
  );
}

/**
 * A route shown as the sheet: the route is a `transparentModal` (see `src/app/_layout.tsx`) and its
 * screen goes in here. Closing slides the sheet away, then pops the route; the screen closes it
 * with `useSheetClose()` (a bare `router.back()` pops at once, with the route's fade).
 */
export function RouteSheet({ padded = false, expandable = true, ...sheet }: SheetOptions) {
  const [visible, setVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const close = () => {
    if (!locked) setVisible(false);
  };
  // Android back slides the sheet away first (only while this route is on top).
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!locked) setVisible(false);
        return true;
      });
      return () => sub.remove();
    }, [locked]),
  );
  return (
    <RouteSheetApi value={{ lock: setLocked, close }}>
      <SheetSurface
        visible={visible}
        locked={locked}
        onClose={close}
        onHidden={goBack}
        padded={padded}
        expandable={expandable}
        {...sheet}
      />
    </RouteSheetApi>
  );
}

const RouteSheetApi = createContext<{ lock: (locked: boolean) => void; close: () => void } | null>(null);
const dismissKeyboard = () => Keyboard.dismiss();
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Keeps the route sheet around a screen from closing while `locked` (an upload in flight). */
export function useSheetLock(locked: boolean) {
  const lock = use(RouteSheetApi)?.lock;
  useEffect(() => lock?.(locked), [lock, locked]);
}

/** Closes the route sheet around a screen (Cancel, after Save) with the same slide as a drag; elsewhere, goes back. */
export function useSheetClose() {
  return use(RouteSheetApi)?.close ?? goBack;
}

type PanConfig = Parameters<typeof usePanGesture>[0];
const SheetDrag = createContext<PanConfig | null>(null);

/** Makes a sheet's header bar drag the sheet, like its grabber. Does nothing outside a sheet. */
export function SheetGrab({ children }: { children: ReactNode }) {
  const pan = usePanGesture(use(SheetDrag) ?? { enabled: false });
  return (
    <GestureDetector gesture={pan}>
      <View>{children}</View>
    </GestureDetector>
  );
}

/** Close with the keyboard up: the keyboard sets the pace (`ridingDrop`); the slide only backs it up. */
const KEYBOARD_CLOSE_MS = 400;

/**
 * How far down a closing sheet has to be so the part of it above the keyboard shrinks with the keyboard
 * (`shown`: that part's height when the close started at keyboard height `kb0`; `kb`: now). The sheet's
 * keyboard padding already carries it down by however far the keyboard has gone. 0 with no keyboard.
 */
function ridingDrop(shown: number, kb0: number, kb: number) {
  'worklet';
  return kb0 > 0 ? shown * (1 - Math.min(1, Math.max(0, kb / kb0))) : 0;
}

/** Full and short heights of the sheet (keyboard padding included), from plain numbers. */
function heights(room: number, top: number, kb: number, fit: number, detent: SheetDetent, expanded: boolean) {
  'worklet';
  const full = room - top;
  // Medium grows with the keyboard, so its content keeps its room above it.
  const short = Math.min(full, detent === 'medium' ? room * 0.6 + kb : fit);
  return { full, short, rest: expanded ? full : short };
}

function SheetSurface({
  visible,
  onClose,
  onHidden,
  detent = 'content',
  expandable = detent === 'medium',
  padded = true,
  locked = false,
  children,
}: SheetOptions & { visible: boolean; locked?: boolean; onClose: () => void; onHidden: () => void }) {
  const t = useTheme();
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const kb = useReanimatedKeyboardAnimation();
  const p = useSharedValue(0);
  /** Finger offset from the resting height (down is positive); 0 at rest. */
  const drag = useSharedValue(0);
  const start = useSharedValue(0);
  const expanded = useSharedValue(false);
  /**
   * While dragging or settling, the sheet is laid out once at its largest height and moved with a
   * transform, so its content (a WebView) isn't re-laid out every frame; the new height lands on release.
   */
  const framed = useSharedValue(false);
  /** A content-height sheet's natural height, measured while it rests. */
  const fit = useSharedValue(0);
  const sheetH = useSharedValue(1000);
  /** The screen the sheet lives in. Full height stops a little below the status bar. */
  const room = useSharedValue(1000);
  const top = insets.top + t.space.s;
  const bottom = insets.bottom;
  const [open, setOpen] = useState(false);
  /** Closing with the keyboard up: its height then (0: it wasn't), and how much of the sheet showed above it. */
  const closeKb = useSharedValue(0);
  const closeShown = useSharedValue(0);

  const hidden = useEffectEvent(onHidden);
  useEffect(() => {
    // ReduceMotion.Never: Reduce Motion is handled below (fade instead of slide), the fade itself stays.
    if (visible) {
      drag.set(0);
      expanded.set(false);
      framed.set(false);
      closeKb.set(0);
      p.set(withTiming(1, { duration: ms.sheetOpen, easing: ease.sheet, reduceMotion: ReduceMotion.Never }));
      return;
    }
    // The keyboard leaves with the sheet, from the first frame of the close (not when the modal goes). With
    // it up, the sheet rides down on it (see the transform below) and the slide is only the fallback.
    const k0 = -kb.height.get();
    if (k0 > 1) {
      closeKb.set(k0);
      closeShown.set(Math.max(0, sheetH.get() - k0));
    }
    const dur = k0 > 1 ? KEYBOARD_CLOSE_MS : ms.sheetClose;
    Keyboard.dismiss();
    // Exits ease out too (faster than the open): the sheet leaves at once instead of lingering.
    p.set(withTiming(0, { duration: dur, easing: k0 > 1 ? ease.inOut : ease.out, reduceMotion: ReduceMotion.Never }));
    // A timer rather than an animation callback: no worklet→JS hop to get right.
    const id = setTimeout(() => hidden(), dur);
    return () => clearTimeout(id);
  }, [visible, p, drag, expanded, framed, kb, closeKb, closeShown, sheetH]);

  const geo = (ex: boolean) => {
    'worklet';
    return heights(room.get(), top, -kb.height.get(), fit.get(), detent, ex);
  };
  /** Glide to short or full from `shown` points tall (still framed), then take the new height. */
  const settle = (full: boolean, shown: number) => {
    'worklet';
    framed.set(true);
    expanded.set(full);
    drag.set(geo(full).rest - shown);
    drag.set(
      withTiming(0, { duration: ms.sheetOpen, easing: ease.sheet }, (done) => {
        'worklet';
        if (done) framed.set(false);
      }),
    );
  };
  /** Grabber tap (or the screen reader's activate): short ↔ full, on the UI thread. */
  const toggle = () => {
    'worklet';
    if (!expandable || locked) return;
    const ex = expanded.get();
    settle(!ex, geo(ex).rest - drag.get());
    scheduleOnRN(setOpen, !ex);
  };

  const pan: PanConfig = {
    enabled: !locked,
    // The grabber strip is 29pt; it reaches up over the sheet's edge for a 44pt target (headers too, harmlessly).
    // Nothing here overlaps a WebView: the grabber and SheetGrab headers sit above the content.
    hitSlop: { top: 15 },
    activeOffsetY: [-8, 8],
    onActivate: () => {
      'worklet';
      framed.set(true);
      start.set(drag.get());
    },
    onUpdate: (e) => {
      'worklet';
      drag.set(start.get() + e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      const g = geo(expanded.get());
      const shown = Math.min(g.rest - drag.get(), expandable ? g.full : g.short);
      const to = sheetRelease(shown, e.velocityY, g.short, g.full, expandable);
      if (to === 'close') {
        // Slide away now, on the UI thread; the JS close (route pop, state) follows when JS gets to it.
        drag.set(withTiming(g.rest, { duration: ms.sheetClose, easing: ease.out }));
        scheduleOnRN(dismissKeyboard);
        return scheduleOnRN(onClose);
      }
      settle(to === 'full', Math.max(0, shown));
      scheduleOnRN(setOpen, to === 'full');
    },
  };
  // No spread in a gesture hook's config: the Worklets plugin rejects it at bundle time.
  const handleDrag = usePanGesture(pan);
  // The grabber's tap is a native gesture raced against the drag (not an RN Pressable inside the pan's
  // detector), so a quick flick can't be split between JS touch handling and the native pan.
  const handleTap = useTapGesture({
    enabled: expandable && !locked,
    hitSlop: { top: 15 },
    onActivate: () => {
      'worklet';
      toggle();
    },
  });
  const handlePan = useExclusiveGestures(handleDrag, handleTap);

  // Every animated style reads its shared values directly: a value read only inside a helper isn't tracked.
  const scrimStyle = useAnimatedStyle(() => {
    const g = heights(room.get(), top, -kb.height.get(), fit.get(), detent, expanded.get());
    const shown = g.rest - drag.get();
    return { opacity: p.get() * Math.min(1, Math.max(0, shown / Math.max(1, g.short))) };
  });
  const sheetStyle = useAnimatedStyle(() => {
    const k = -kb.height.get();
    const ex = expanded.get();
    const d = drag.get();
    const g = heights(room.get(), top, k, fit.get(), detent, ex);
    // How much of the sheet shows: never taller than it may grow.
    const shown = Math.min(g.rest - d, expandable ? g.full : g.short);
    // Framed (moving): laid out at the largest height it can reach, the part below `shown` pushed off
    // screen. At rest: its own height, and a resting content sheet sizes itself (and is measured).
    const frame = expandable ? g.full : g.short;
    const fr = framed.get();
    const auto = detent === 'content' && !ex && !fr;
    return {
      height: fr ? frame : auto ? 'auto' : g.rest,
      maxHeight: g.full,
      // Above the keyboard when it's up, above the home indicator / nav bar when it's down.
      paddingBottom: Math.max(bottom, k) + t.space.m,
      opacity: reduce ? p.get() : 1,
      // Closing over the keyboard: the part above it shrinks with it, so both are gone together.
      transform: [
        {
          translateY:
            (reduce ? 0 : Math.max((1 - p.get()) * sheetH.get(), ridingDrop(closeShown.get(), closeKb.get(), k))) +
            (fr ? frame - shown : 0),
        },
      ],
    };
  });

  return (
    <View style={sty.root} onLayout={(e) => room.set(e.nativeEvent.layout.height)}>
      <Animated.View style={[StyleSheet.absoluteFill, sty.scrim, scrimStyle]}>
        <Pressable style={sty.flex} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          sheetH.set(h);
          if (!expanded.get() && !framed.get()) fit.set(h);
        }}
        style={[sty.sheet, padded && sty.padded, sheetStyle]}
      >
        <GestureDetector gesture={handlePan}>
          <View
            style={sty.handle}
            accessible={expandable}
            accessibilityRole="button"
            accessibilityLabel={open ? 'Shrink sheet' : 'Expand sheet'}
            accessibilityActions={[{ name: 'activate' }]}
            onAccessibilityAction={() => toggle()}
            importantForAccessibility={expandable ? 'auto' : 'no-hide-descendants'}
          >
            <View style={sty.grabber} />
          </View>
        </GestureDetector>
        {/* Inside the sheet nothing sits under the status bar or the home indicator: the sheet pads for both. */}
        <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0, bottom: 0 }}>
          <SheetDrag value={pan}>
            <View style={sty.body}>{children}</View>
          </SheetDrag>
        </SafeAreaInsetsContext.Provider>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  // Natural height while the sheet sizes itself; fills it (and shrinks for the keyboard) once it has a height.
  body: { flexGrow: 1, flexShrink: 1 },
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: t.colors.scrim },
  sheet: {
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    overflow: 'hidden',
  },
  padded: { paddingHorizontal: t.space.l },
  // A wide strip to grab, the bar centred in it.
  handle: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: t.space.m },
  grabber: { width: 36, height: 5, borderRadius: 3, backgroundColor: t.colors.fillStrong },
}));
