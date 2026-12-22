import { type GestureResponderEvent, Pressable, type PressableProps } from 'react-native';
import Animated, {
  Easing,
  type EntryExitAnimationFunction,
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

/**
 * Motion for the whole app: one set of curves and durations, so screens get polish from the kit.
 * Enter and exit ease out; things already on screen move ease-in-out; nothing eases in.
 */
export const ease = {
  out: Easing.bezier(0.23, 1, 0.32, 1),
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** iOS sheet curve. */
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
};

export const ms = { press: 100, release: 160, exit: 150, enter: 220, sheetOpen: 300, sheetClose: 200 } as const;

/**
 * `unstable_pressDelay` for rows and cards in scroll views: the pressed look waits this long, so flinging a
 * list doesn't flash the row under the finger (UIScrollView's delaysContentTouches). A quick tap still
 * shows it. Not for buttons, chips or tab bars.
 */
export const ROW_PRESS_DELAY = 130;

/** Opacity only, so it stays under Reduce Motion (nothing moves). */
export const fadeIn = FadeIn.duration(ms.enter).easing(ease.out).reduceMotion(ReduceMotion.Never);
export const fadeOut = FadeOut.duration(ms.exit).easing(ease.out).reduceMotion(ReduceMotion.Never);

/**
 * Fade in while settling `dy` points into place (negative: from above). Pass `reduce` from
 * `useReducedMotion()`: the movement goes, the fade stays.
 */
export function riseIn(dy: number, reduce: boolean, duration: number = ms.enter): EntryExitAnimationFunction {
  const from = reduce ? 0 : dy;
  return () => {
    'worklet';
    // Never: Reduce Motion already zeroed the movement; the fade must still play.
    const cfg = { duration, easing: ease.out, reduceMotion: ReduceMotion.Never };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: from }] },
      animations: { opacity: withTiming(1, cfg), transform: [{ translateY: withTiming(0, cfg) }] },
    };
  };
}

/** Fade in from 95% scale (never from 0). Scale is dropped under Reduce Motion. */
export function popIn(reduce: boolean, duration: number = ms.enter): EntryExitAnimationFunction {
  const from = reduce ? 1 : 0.95;
  return () => {
    'worklet';
    const cfg = { duration, easing: ease.out, reduceMotion: ReduceMotion.Never };
    return {
      initialValues: { opacity: 0, transform: [{ scale: from }] },
      animations: { opacity: withTiming(1, cfg), transform: [{ scale: withTiming(1, cfg) }] },
    };
  };
}

export const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Press feedback: scale to `to` on press-in, back on release, on the UI thread with no re-render.
 * Interruptible (a quick tap retargets mid-flight); jumps without animating under Reduce Motion.
 * Use with `AnimatedPressable` and a non-function `style`. `opacity`, when given, is owned here
 * (keep it out of the static style): `base` (e.g. 0.5 when disabled), dimming to `base * pressed`.
 */
export function usePressScale(
  to: number,
  { onPressIn, onPressOut }: Pick<PressableProps, 'onPressIn' | 'onPressOut'> = {},
  opacity?: { base: number; pressed: number },
) {
  const s = useSharedValue(1);
  const base = opacity?.base;
  const dim = opacity?.pressed ?? 1;
  const style = useAnimatedStyle(() => {
    const v = s.get();
    if (base === undefined) return { transform: [{ scale: v }] };
    const progress = (1 - v) / (1 - to);
    return { transform: [{ scale: v }], opacity: base * (1 - progress * (1 - dim)) };
  });
  return {
    style,
    onPressIn: (e: GestureResponderEvent) => {
      s.set(withTiming(to, { duration: ms.press, easing: ease.out, reduceMotion: ReduceMotion.System }));
      onPressIn?.(e);
    },
    onPressOut: (e: GestureResponderEvent) => {
      s.set(withTiming(1, { duration: ms.release, easing: ease.out, reduceMotion: ReduceMotion.System }));
      onPressOut?.(e);
    },
  };
}
