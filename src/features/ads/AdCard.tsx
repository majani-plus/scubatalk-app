import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { type Ad, resolveLink } from 'scubatalk-sdk';
import { openLink } from '@/features/content/links';
import { isSite } from '@/lib/sitePage';
import { makeStyles, useTheme } from '@/theme';
import { BottomSheet, Button, Text } from '@/ui';
import { adSize, isTall } from './placement';
import { sa } from './strings';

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
export function AdCard({ ads }: { ads: readonly Ad[] }) {
  const t = useTheme();
  const st = useStyles();
  const window = useWindowDimensions();
  const still = useReducedMotion();
  const [room, setRoom] = useState(window.width - t.space.l * 2);
  const [, setLoaded] = useState(0);
  const [failed, setFailed] = useState<readonly string[]>([]);
  const [why, setWhy] = useState(false);
  const shown = ads.filter((a) => !failed.includes(a.imageUrl));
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
      </View>
      <View style={st.images}>
        {shown.map((a) => (
          <Pressable
            key={a.imageUrl}
            accessibilityRole="link"
            accessibilityLabel={sa.label(isSite(a.url) ? undefined : new URL(a.url).hostname.replace(/^www\./, ''))}
            onPress={() => void openLink(resolveLink(a.url))}
          >
            <Image
              source={a.imageUrl}
              style={adSize(sizes.get(a.imageUrl) ?? guess(a), room, tall, t.space.m)}
              contentFit="contain"
              cachePolicy="memory-disk"
              autoplay={!still}
              accessible={false}
              onLoad={(e) => {
                if (sizes.has(a.imageUrl) || !e.source.width || !e.source.height) return;
                sizes.set(a.imageUrl, {
                  width: e.source.width,
                  height: e.source.height,
                });
                setLoaded((n) => n + 1);
              }}
              onError={() => setFailed((f) => [...f, a.imageUrl])}
            />
          </Pressable>
        ))}
      </View>
      <BottomSheet visible={why} onClose={() => setWhy(false)}>
        <View style={st.sheet}>
          <Text variant="title3" accessibilityRole="header">
            {sa.whyTitle}
          </Text>
          {sa.whyText.map((x) => (
            <Text key={x} variant="bodyUI" color="ink2">
              {x}
            </Text>
          ))}
          <Button variant="tonal" title={sa.close} onPress={() => setWhy(false)} />
        </View>
      </BottomSheet>
    </View>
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
