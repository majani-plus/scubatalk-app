import { FlashList } from '@shopify/flash-list';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { MediaSummary } from 'scubatalk-sdk';
import { ago, idParam } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Chip, EmptyState, FloatingButton, ScreenHeader, Skeleton, Text, useTabBarSpace } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { type MediaSource, useMediaList } from './queries';
import { sm } from './strings';

type Filter = 'latest' | 'albums' | 'mine';
const COLS = 3;

/**
 * The media gallery: filter chips, a three-column grid, infinite paging. With a `member`, `album` or
 * `category` param it shows just that, titled with `name`.
 */
export function MediaScreen() {
  const tabSpace = useTabBarSpace();
  const t = useTheme();
  const st = useStyles();
  const { width } = useWindowDimensions();
  const { loggedIn, user } = useSession();
  const params = useLocalSearchParams<{ member?: string; album?: string; category?: string; name?: string }>();
  const [filter, setFilter] = useState<Filter>('latest');
  const fixed: MediaSource | undefined = params.album
    ? { kind: 'album', id: idParam(params.album) }
    : params.category
      ? { kind: 'category', id: idParam(params.category) }
      : params.member
        ? { kind: 'member', id: idParam(params.member) }
        : undefined;
  const src: MediaSource =
    fixed ??
    (filter === 'mine' && loggedIn && user
      ? { kind: 'member', id: user.id }
      : { kind: filter === 'albums' ? 'albums' : 'all' });
  const q = useMediaList(src);
  const pull = usePullRefresh(q.refetch, ['media-list', src.kind, 'id' in src ? src.id : 0]);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  const tile = Math.floor((width - t.space.l * 2 - t.space.xs * (COLS - 1)) / COLS);

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        key={`${src.kind}${'id' in src ? src.id : ''}`}
        data={items}
        numColumns={COLS}
        keyExtractor={(x) => `${x.type}${x.id}`}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 160 }}
        refreshControl={
          <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
        }
        onEndReached={() => {
          if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {fixed ? params.name || sm.title : sm.title}
            </Text>
            {!fixed && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={st.bleed}
                contentContainerStyle={st.chips}
              >
                <Chip label={sm.filters.latest} strong={filter === 'latest'} onPress={() => setFilter('latest')} />
                <Chip label={sm.filters.albums} strong={filter === 'albums'} onPress={() => setFilter('albums')} />
                {loggedIn && (
                  <Chip label={sm.filters.mine} strong={filter === 'mine'} onPress={() => setFilter('mine')} />
                )}
              </ScrollView>
            )}
            {q.isPending ? (
              <GridSkeleton tile={tile} />
            ) : q.isError && !q.data ? (
              <EmptyState
                icon="error"
                title={sm.loadError}
                text={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            ) : !items.length ? (
              <EmptyState icon="photo" title={sm.empty} text={sm.emptyText} />
            ) : null}
          </View>
        }
        renderItem={({ item, index }) => <Tile item={item} size={tile} col={index % COLS} />}
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={st.more} color={t.colors.ink3} /> : null}
      />
      {loggedIn && !fixed && (
        <View style={[st.fab, { bottom: tabSpace - 30 }]}>
          <FloatingButton title={sm.upload} icon="photo" onPress={() => guardWrite() && router.push('/media-upload')} />
        </View>
      )}
    </View>
  );
}

/** `col` shifts the tile inside its FlashList cell so the gaps come out even. */
function Tile({ item, size, col }: { item: MediaSummary; size: number; col: number }) {
  const t = useTheme();
  const st = useStyles();
  const album = item.type === 'album';
  const badge = album ? sm.album : item.type === 'video' ? sm.video : undefined;
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole={album ? 'link' : 'button'}
      accessibilityLabel={[item.title, badge, item.author?.name, ago(item.date)].filter(Boolean).join(', ')}
      // Albums have their own id space and open as a grid of their own.
      onPress={() =>
        album
          ? router.push({ pathname: '/media', params: { album: item.id, name: item.title } })
          : router.push({ pathname: '/media/[id]', params: { id: item.id } })
      }
      style={({ pressed }) => [
        st.tile,
        { width: size, height: size, marginLeft: (col * t.space.xs) / COLS },
        pressed && st.pressed,
      ]}
    >
      {!!item.thumbnailUrl && (
        <Image
          source={item.thumbnailUrl}
          style={StyleSheet.absoluteFill}
          recyclingKey={item.thumbnailUrl}
          cachePolicy="memory-disk"
          transition={120}
        />
      )}
      <View style={st.outline} pointerEvents="none" />
      {/* ponytail: the SDK has no video length yet; show "1:24" here once MediaSummary carries it. */}
      {!!badge && (
        <View style={st.badge}>
          <Text variant="caption" color="onNavy">
            {badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function GridSkeleton({ tile }: { tile: number }) {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {Array.from({ length: 9 }, (_, i) => (
        <Skeleton key={i} width={tile} height={tile} radius={0} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  head: { gap: t.space.m, paddingBottom: t.space.l },
  bleed: { marginHorizontal: -t.space.l },
  chips: { gap: t.space.s, paddingHorizontal: t.space.l, paddingVertical: t.space.xs },
  tile: { marginBottom: t.space.xs, backgroundColor: t.colors.fillStrong, overflow: 'hidden' },
  pressed: { opacity: 0.8 },
  outline: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: t.colors.lineStrong },
  badge: {
    position: 'absolute',
    left: t.space.xs,
    bottom: t.space.xs,
    paddingHorizontal: t.space.s,
    paddingVertical: t.space.xxs,
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.scrim,
  },
  more: { marginTop: t.space.l },
  fab: { position: 'absolute', right: t.space.l, bottom: 110 },
  skel: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs },
}));
