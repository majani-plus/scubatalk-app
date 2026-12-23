import { Image } from 'expo-image';
import { type ComponentRef, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { type Ad, resolveLink } from 'scubatalk-sdk';
import { openLink } from '@/features/content/links';
import { isSite } from '@/lib/sitePage';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Button, IconButton, Text } from '@/ui';
import { su } from '@/features/support/strings';
import { openSupport, useSupporter } from '@/features/support/support';
import { adSize, isTall, sellsUpgrade } from './placement';
import { sa } from './strings';
import { noteAdClick, useAdSeen } from './useAdSeen';

type Size = { width: number; height: number };
/** Real sizes seen this session, so an ad scrolled back to doesn't change height again. */
const sizes = new Map<string, Size>();
/** Until an ad has loaded: the usual sizes, so most don't move the list when they do. */
const guess = (a: Ad): Size =>
  a.width && a.height
    ? { width: a.width, height: a.height }
    : isTall(a)
      ? { width: 160, height: 600 }
      : { width: 728, height: 90 };

/** ScubaBoard's ads in a card like the ones around it. Images are shown whole, with square corners. */
export function AdCard({
  ads,
  path,
  onClose,
}: {
  ads: readonly Ad[];
  /** The ScubaBoard page they came on, e.g. `/forums/43/`. */
  path: string;
  /** Adds a close button. */
  onClose?: () => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const window = useWindowDimensions();
  const [room, setRoom] = useState(window.width - t.space.l * 2);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const [why, setWhy] = useState(false);
  const { canAsk } = useSupporter();
  const toSupport = useRef(false);
  // "Go Red" is only for members known not to support ScubaBoard already.
  const shown = ads.filter((a) => !failed.includes(a.imageUrl) && (canAsk || !sellsUpgrade(a)));
  if (!shown.length) return null;
  const tall = shown.filter(isTall).length;
  return (
    <View style={st.card} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      <View style={st.head}>
        <View style={st.chip}>
          <Text variant="caption" color="ink2">
            {sa.chip}
          </Text>
        </View>
        <Text variant="footnote" weight="600" color="ink2" style={st.flex}>
          {sa.from}
        </Text>
        <Pressable accessibilityRole="button" onPress={() => setWhy(true)} style={st.why}>
          <Text variant="footnote" weight="600" color="link">
            {sa.why}
          </Text>
        </Pressable>
        {onClose && <IconButton icon="close" label={sa.hide} tone="none" onPress={onClose} style={st.hide} />}
      </View>
      <View style={st.images}>
        {shown.map((a) => (
          <AdImage
            key={a.imageUrl}
            ad={a}
            path={path}
            room={room}
            tall={tall}
            onFail={() => setFailed((f) => [...f, a.imageUrl])}
          />
        ))}
      </View>
      <BottomSheet
        visible={why}
        onClose={() => setWhy(false)}
        onClosed={() => {
          if (toSupport.current) openSupport();
          toSupport.current = false;
        }}
      >
        <View style={st.sheet}>
          <Text variant="title3" accessibilityRole="header">
            {sa.whyTitle}
          </Text>
          {sa.whyText.map((x) => (
            <Text key={x} variant="bodyUI" color="ink2">
              {x}
            </Text>
          ))}
          {canAsk && (
            <>
              <Text variant="bodyUI" color="ink2">
                {su.removeAdsText}
              </Text>
              <Button
                variant="navy"
                title={su.removeAds}
                onPress={() => {
                  toSupport.current = true;
                  setWhy(false);
                }}
              />
            </>
          )}
          <Button variant="tonal" title={sa.close} onPress={() => setWhy(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

function AdImage({
  ad,
  path,
  room,
  tall,
  onFail,
}: {
  ad: Ad;
  path: string;
  room: number;
  tall: number;
  onFail: () => void;
}) {
  const t = useTheme();
  const still = useReducedMotion();
  const view = useRef<ComponentRef<typeof View>>(null);
  const [loaded, setLoaded] = useState(false);
  const [size, setSize] = useState(() => sizes.get(ad.imageUrl) ?? guess(ad));
  useAdSeen(ad, view, loaded);
  return (
    <Pressable
      ref={view}
      accessibilityRole="link"
      accessibilityLabel={sa.label(isSite(ad.url) ? undefined : new URL(ad.url).hostname.replace(/^www\./, ''))}
      onPress={() => {
        noteAdClick(ad, path);
        // "Go Red" opens the app's own membership screen.
        if (sellsUpgrade(ad)) openSupport();
        else void openLink(resolveLink(ad.url));
      }}
    >
      <Image
        source={ad.imageUrl}
        style={adSize(size, room, tall, t.space.m)}
        contentFit="contain"
        // onLoad must report the ad's real size, not one shrunk to the guessed box.
        allowDownscaling={false}
        cachePolicy="memory-disk"
        autoplay={!still}
        accessible={false}
        onLoad={(e) => {
          const { width, height } = e.source;
          if (width && height) {
            sizes.set(ad.imageUrl, { width, height });
            setSize({ width, height });
          }
          setLoaded(true);
        }}
        onError={onFail}
      />
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    ...t.elevation.card,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    minHeight: t.size.touchMin,
    paddingHorizontal: t.space.l,
  },
  chip: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.fill,
  },
  hide: { marginRight: -t.space.m },
  why: { minHeight: t.size.touchMin, justifyContent: 'center' },
  // Bottom space as deep as the card's rounded corners reach, so they never clip an ad.
  images: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: t.space.m,
    paddingBottom: t.space.xl,
  },
  sheet: { gap: t.space.m },
}));
