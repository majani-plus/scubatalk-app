import { FlashList } from '@shopify/flash-list';
import { SessionChecking } from '@/features/account/SessionChecking';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import type { ResourceSummary } from 'scubatalk-sdk';
import { ago, count, idParam } from '@/lib/format';
import { usePullRefresh } from '@/lib/usePullRefresh';
import { errorMessage } from '@/sdk/query';
import { useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { avatarColors, Button, Chip, EmptyState, Icon, ScreenHeader, Skeleton, Text } from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { monogram } from './monogram';
import { type ResourceSource, useResourceList } from './queries';
import { sr } from './strings';

type Filter = 'all' | 'watched';

/**
 * The resource library: filter chips and cards. Members only. An `author` or `category` param (with its
 * `name`) shows just that member's resources or that category.
 */
export function ResourcesScreen() {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn, checking } = useSession();
  const params = useLocalSearchParams<{ author?: string; category?: string; name?: string }>();
  const src: ResourceSource = params.author
    ? { kind: 'author', id: idParam(params.author) }
    : params.category
      ? { kind: 'category', id: idParam(params.category) }
      : { kind: 'all' };
  const [filter, setFilter] = useState<Filter>('all');
  const q = useResourceList(loggedIn, src);
  const pull = usePullRefresh(q.refetch, src.kind === 'all' ? ['resources'] : ['resources', src.kind, src.id]);
  const all = loggedIn ? (q.data?.pages.flatMap((p) => p.items) ?? []) : [];
  // ponytail: "Watched" filters the pages already loaded (the SDK has no watched-resources list);
  // it pages by button so it never walks the whole library. Server-side filter when the SDK gets one.
  const items = filter === 'watched' ? all.filter((r) => r.watched) : all;
  const more = () => {
    if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
  };

  return (
    <View style={st.screen}>
      <ScreenHeader />
      <FlashList
        // Header content (banners, chips, states) changes height after rows load: keep the top in view.
        maintainVisibleContentPosition={{ disabled: true }}
        data={items}
        keyExtractor={(x) => String(x.id)}
        contentContainerStyle={{ paddingHorizontal: t.space.l, paddingBottom: 140 }}
        refreshControl={
          loggedIn ? (
            <RefreshControl refreshing={pull.refreshing} onRefresh={pull.onRefresh} tintColor={t.colors.ink3} />
          ) : undefined
        }
        onEndReached={filter === 'all' ? more : undefined}
        ListHeaderComponent={
          <View style={st.head}>
            <Text variant="title1" accessibilityRole="header">
              {src.kind === 'author'
                ? sr.byTitle(params.name ?? '')
                : src.kind === 'category'
                  ? params.name || sr.title
                  : sr.title}
            </Text>
            {src.kind === 'all' && (
              <Text variant="subhead" color="ink2">
                {sr.subtitle}
              </Text>
            )}
            {!loggedIn && checking ? (
              <SessionChecking />
            ) : !loggedIn ? (
              <EmptyState
                icon="key"
                title={sr.guest.title}
                text={sr.guest.text}
                action={sr.guest.action}
                onAction={() => router.push('/login')}
              />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={st.bleed}
                  contentContainerStyle={st.chips}
                >
                  <Chip label={sr.filters.all} strong={filter === 'all'} onPress={() => setFilter('all')} />
                  <Chip label={sr.filters.watched} strong={filter === 'watched'} onPress={() => setFilter('watched')} />
                </ScrollView>
                {q.isPending ? (
                  <CardsSkeleton />
                ) : q.isError && !q.data ? (
                  <EmptyState
                    icon="error"
                    title={sr.loadError}
                    text={errorMessage(q.error)}
                    action={s.common.retry}
                    onAction={() => void q.refetch()}
                  />
                ) : !items.length ? (
                  <EmptyState icon="list" title={filter === 'watched' ? sr.emptyWatched : sr.empty} />
                ) : null}
              </>
            )}
          </View>
        }
        ItemSeparatorComponent={() => <View style={st.gap} />}
        renderItem={({ item }) => <ResourceCard r={item} />}
        ListFooterComponent={
          q.isFetchingNextPage ? (
            <ActivityIndicator style={st.more} color={t.colors.ink3} />
          ) : filter === 'watched' && q.hasNextPage ? (
            <Button variant="tonal" small title={sr.loadMore} onPress={more} style={st.more} />
          ) : null
        }
      />
    </View>
  );
}

function ResourceCard({ r }: { r: ResourceSummary }) {
  const st = useStyles();
  const stats = resourceStats(r.rating, r.downloads, r.updated);
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={[r.title, r.version, r.moderated && sr.awaiting, r.tagLine, stats.label]
        .filter(Boolean)
        .join(', ')}
      onPress={() => router.push({ pathname: '/resource/[id]', params: { id: r.id } })}
      style={({ pressed }) => [st.card, pressed && st.pressed]}
    >
      <ResourceTile title={r.title} iconUrl={r.iconUrl} />
      <View style={st.body}>
        <Text variant="headline">
          {r.title}
          {!!r.version && (
            <Text variant="footnote" color="ink3">
              {`  ${r.version}`}
            </Text>
          )}
        </Text>
        {r.moderated && <AwaitingApproval />}
        {!!r.tagLine && (
          <Text variant="subhead" color="ink2">
            {r.tagLine}
          </Text>
        )}
        <ResourceStats rating={r.rating} downloads={r.downloads} updated={r.updated} />
      </View>
    </Pressable>
  );
}

/** Amber "Awaiting approval" tag: only the author and moderators see the resource until it's approved. */
function AwaitingApproval() {
  const st = useStyles();
  return (
    <View style={st.awaiting}>
      <Icon name="time" size={13} color="onWarningContainer" />
      <Text variant="caption" color="onWarningContainer">
        {sr.awaiting}
      </Text>
    </View>
  );
}

/** The resource's icon, or its monogram on a colour picked from the title. Decorative. */
export function ResourceTile({ title, iconUrl, size = 52 }: { title: string; iconUrl?: string; size?: number }) {
  const t = useTheme();
  const [bg, fg] = avatarColors(title);
  const box = { width: size, height: size, borderRadius: t.radius.tile };
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {iconUrl ? (
        <Image source={iconUrl} style={box} recyclingKey={iconUrl} transition={120} cachePolicy="memory-disk" />
      ) : (
        <View style={[box, { backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }]}>
          <Text
            allowFontScaling={false}
            weight="800"
            style={{ color: fg, fontSize: size * 0.38, lineHeight: size * 0.46 }}
          >
            {monogram(title)}
          </Text>
        </View>
      )}
    </View>
  );
}

/** Visible stat strings plus one sentence for screen readers. */
export const resourceStats = (rating?: number, downloads?: number, updated?: number) => {
  // The site shows 0 stars for unrated resources; say nothing rather than "0.0".
  if (!rating) rating = undefined;
  const parts = {
    downloads: downloads !== undefined ? sr.downloads(downloads, count(downloads)) : undefined,
    updated: updated ? sr.updated(ago(updated)) : undefined,
  };
  return {
    ...parts,
    label: [rating !== undefined && sr.rating(rating), parts.downloads, parts.updated].filter(Boolean).join(', '),
  };
};

/** ★ 4.8 · 12.4K downloads · Updated 3 Oct. Read as part of the parent's label. */
export function ResourceStats({
  rating,
  downloads,
  updated,
}: {
  rating?: number;
  downloads?: number;
  updated?: number;
}) {
  const st = useStyles();
  const x = resourceStats(rating, downloads, updated);
  if (!rating) rating = undefined;
  if (rating === undefined && !x.downloads && !x.updated) return null;
  return (
    <View style={st.stats} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {rating !== undefined && (
        <View style={st.rating}>
          <Icon name="star" filled size={14} color="action" />
          <Text variant="footnote" weight="700" tabular>
            {rating.toFixed(1)}
          </Text>
        </View>
      )}
      {!!x.downloads && (
        <Text variant="footnote" color="ink2">
          {x.downloads}
        </Text>
      )}
      {!!x.updated && (
        <Text variant="footnote" color="ink2">
          {x.updated}
        </Text>
      )}
    </View>
  );
}

function CardsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={st.card}>
          <Skeleton width={52} height={52} radius={14} />
          <View style={st.body}>
            <Skeleton width="60%" height={18} />
            <Skeleton width="90%" height={14} />
            <Skeleton width="50%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  head: { gap: t.space.s, paddingBottom: t.space.l },
  bleed: { marginHorizontal: -t.space.l, marginTop: t.space.s },
  chips: { gap: t.space.s, paddingHorizontal: t.space.l, paddingVertical: t.space.xs },
  gap: { height: t.space.m },
  card: {
    flexDirection: 'row',
    gap: t.space.l,
    padding: t.space.l,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    ...t.elevation.card,
  },
  pressed: { backgroundColor: t.colors.fill },
  awaiting: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.space.xs,
    paddingHorizontal: t.space.s,
    paddingVertical: t.space.xxs,
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.warningContainer,
  },
  body: { flex: 1, gap: t.space.xs },
  stats: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.m, rowGap: t.space.xxs },
  rating: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs },
  more: { marginTop: t.space.l, alignSelf: 'center' },
  skel: { gap: t.space.m, marginTop: t.space.s },
}));
