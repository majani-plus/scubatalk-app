import { Image } from 'expo-image';
import { type ReactNode, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Button, Text } from '@/ui';
import { ss } from '../strings';
import { bannerShift, clamp, CROP_BOX, cropSpace, dragPercent, startCrop } from './crop';

/** Bottom sheet shell for the photo adjusters. */
function Sheet({
  visible,
  title,
  help,
  canSave,
  onSave,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  help: string;
  canSave: boolean;
  onSave: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const st = useStyles();
  return (
    <BottomSheet visible={visible} onClose={onClose} padded={false}>
      <View style={st.body}>
        <Text variant="title2" accessibilityRole="header">
          {title}
        </Text>
        <Text variant="subhead" color="ink2">
          {help}
        </Text>
        {children}
        <Button title={ss.saveCrop} block disabled={!canSave} onPress={onSave} />
        <Button variant="plain" title={ss.cropCancel} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

type Size = { w: number; h: number };

/**
 * Drag a photo inside a square to choose the avatar crop. `uri` set = open: a picked photo or the current
 * avatar's original. Saves the site's crop offsets (see `CROP_BOX`).
 */
export function AvatarCropSheet({
  uri,
  start,
  box = CROP_BOX,
  onSave,
  onClose,
}: {
  uri?: string;
  /** The saved crop (`account.avatar()`); a picked photo starts centred. */
  start?: { x: number; y: number };
  /** The site's crop space (`account.avatar().size`). */
  box?: number;
  /** The crop offsets, and the same as `contentPosition` percentages for a preview. */
  onSave: (x: number, y: number, pos: { left: `${number}%`; top: `${number}%` }) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const { width } = useWindowDimensions();
  const frame = Math.min(width - t.space.xxl * 2, 320);
  const k = frame / box;
  const [size, setSize] = useState<Size>();
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(uri);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  // A new photo: measure it again.
  if (uri !== shown) {
    setShown(uri);
    setSize(undefined);
    setFailed(false);
  }
  const space = size ? cropSpace(size.w, size.h, box) : undefined;
  const maxX = space?.maxX ?? 0;
  const maxY = space?.maxY ?? 0;
  // Screen readers step along the long side, a tenth at a time; `now` is that position in percent.
  const long = maxX >= maxY ? 'x' : 'y';
  const max = Math.max(maxX, maxY);
  const [now, setNow] = useState(50);
  const report = (v: number) => setNow(max ? Math.round((v / max) * 100) : 0);

  const pan = usePanGesture({
    onActivate: () => {
      'worklet';
      sx.set(x.get());
      sy.set(y.get());
    },
    onUpdate: (e) => {
      'worklet';
      x.set(clamp(sx.get() - e.translationX / k, 0, maxX));
      y.set(clamp(sy.get() - e.translationY / k, 0, maxY));
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(report, long === 'x' ? x.get() : y.get());
    },
  });
  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -x.get() * k }, { translateY: -y.get() * k }],
  }));

  const step = (dir: 1 | -1) => {
    const v = long === 'x' ? x : y;
    v.set(clamp(v.get() + (dir * max) / 10, 0, max));
    report(v.get());
  };

  return (
    <Sheet
      visible={!!uri}
      title={ss.cropTitle}
      help={size && max === 0 && start ? ss.cropNothing : ss.cropHelp}
      // A square photo has nothing to adjust, but a new one can still be used.
      canSave={!!size && (max > 0 || !start)}
      onSave={() => {
        const cx = Math.round(x.get());
        const cy = Math.round(y.get());
        onSave(cx, cy, { left: `${maxX ? (cx / maxX) * 100 : 50}%`, top: `${maxY ? (cy / maxY) * 100 : 50}%` });
      }}
      onClose={onClose}
    >
      <GestureDetector gesture={pan}>
        <View
          style={[st.frame, { width: frame, height: frame, borderRadius: t.radius.tile }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={ss.cropLabel}
          accessibilityValue={{ min: 0, max: 100, now }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        >
          {!!uri && (
            <Animated.View
              style={[
                space ? { width: space.w * k, height: space.h * k } : { width: frame, height: frame },
                imageStyle,
              ]}
            >
              <Image
                source={{ uri }}
                style={st.fill}
                contentFit="fill"
                onLoad={(e) => {
                  const s = { w: e.source.width, h: e.source.height };
                  const c = startCrop(s.w, s.h, box, start);
                  const sp = cropSpace(s.w, s.h, box);
                  const m = Math.max(sp.maxX, sp.maxY);
                  x.set(c.x);
                  y.set(c.y);
                  setNow(m ? Math.round(((sp.maxX >= sp.maxY ? c.x : c.y) / m) * 100) : 0);
                  setSize(s);
                }}
                onError={() => setFailed(true)}
              />
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      {failed && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {ss.photoLoadFailed}
        </Text>
      )}
    </Sheet>
  );
}

/** The profile banner's frame: wide, like the profile header. */
const BANNER_ASPECT = 3;

/** Drag a banner up or down to choose its focus (percent from the top). `uri` set = open. */
export function BannerPositionSheet({
  uri,
  startPct = 50,
  onSave,
  onClose,
}: {
  uri?: string;
  /** The saved focus (`Member.banner.positionY`); a picked photo starts in the middle. */
  startPct?: number;
  onSave: (pct: number) => void;
  onClose: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const { width } = useWindowDimensions();
  const frameW = width - t.space.xxl * 2;
  const frameH = frameW / BANNER_ASPECT;
  const [imageH, setImageH] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(uri);
  const pct = useSharedValue(50);
  const start = useSharedValue(50);
  const [now, setNow] = useState(50);
  if (uri !== shown) {
    setShown(uri);
    setImageH(undefined);
    setFailed(false);
    setNow(50);
  }
  const h = imageH ?? frameH;

  const pan = usePanGesture({
    activeOffsetY: [-4, 4],
    onActivate: () => {
      'worklet';
      start.set(pct.get());
    },
    onUpdate: (e) => {
      'worklet';
      pct.set(dragPercent(start.get(), e.translationY, h, frameH));
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(setNow, Math.round(pct.get()));
    },
  });
  const imageStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bannerShift(pct.get(), h, frameH) }] }));
  const step = (dir: 1 | -1) => {
    const v = clamp(now + dir * 10, 0, 100);
    pct.set(v);
    setNow(v);
  };

  return (
    <Sheet
      visible={!!uri}
      title={ss.bannerTitle}
      help={ss.bannerHelp}
      canSave={!!imageH}
      onSave={() => onSave(Math.round(pct.get()))}
      onClose={onClose}
    >
      <GestureDetector gesture={pan}>
        <View
          style={[st.frame, { width: frameW, height: frameH, borderRadius: t.radius.tile }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={ss.bannerLabel}
          accessibilityValue={{ min: 0, max: 100, now, text: ss.percentFromTop(now) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        >
          {!!uri && (
            <Animated.View style={[{ width: frameW, height: h }, imageStyle]}>
              <Image
                source={{ uri }}
                style={st.fill}
                contentFit="fill"
                onLoad={(e) => {
                  pct.set(startPct);
                  setNow(startPct);
                  setImageH((frameW * e.source.height) / e.source.width);
                }}
                onError={() => setFailed(true)}
              />
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      {failed && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {ss.photoLoadFailed}
        </Text>
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  body: { padding: t.space.xxl, gap: t.space.l, alignItems: 'stretch' },
  frame: { alignSelf: 'center', overflow: 'hidden', backgroundColor: t.colors.fill },
  fill: { width: '100%', height: '100%' },
}));
