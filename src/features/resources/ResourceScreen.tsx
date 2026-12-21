import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { parseContent } from 'scubatalk-sdk';
import { SessionChecking } from '@/features/account/SessionChecking';
import { PostContent } from '@/features/content/PostContent';
import { idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { ActionSheet, Banner, Button, Chip, EmptyState, IconButton, ScreenHeader, Skeleton, Text } from '@/ui';
import { cachedResourceWatched, useDownloadResource, useResource, useWatchResource } from './queries';
import { ResourceReviews } from './Reviews';
import { ResourceStats, ResourceTile, resourceStats } from './ResourcesScreen';
import { sr } from './strings';
import { ResourceUpdates } from './Updates';

/**
 * Resource overview: header, stats, Download, Watch, Rate, category, description, reviews. Members only.
 * `review` (from a review link or alert) scrolls to that review and outlines it.
 */
export function ResourceScreen() {
  const t = useTheme();
  const st = useStyles();
  const params = useLocalSearchParams<{ id: string; review?: string }>();
  const id = idParam(params.id);
  const reviewId = idParam(params.review);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);
  const { loggedIn, checking, user } = useSession();
  const q = useResource(id, loggedIn);
  const download = useDownloadResource(id);
  const watch = useWatchResource(id);
  // Known only from a cached library list; after a toggle, what we set.
  const [watched, setWatched] = useState(() => cachedResourceWatched(id));
  const r = q.data;
  const html = r?.descriptionHtml;
  const own = !!user && r?.author?.id === user.id;
  const blocks = useMemo(() => (html ? parseContent(html) : []), [html]);
  const [menu, setMenu] = useState(false);
  const author = !!r?.canPostUpdate;
  const openUpdate = (mode: 'update' | 'version') =>
    guardWrite() &&
    router.push({
      pathname: '/resource-update',
      params: { id, mode, current: r?.version ?? '' },
    } as unknown as Href);

  return (
    <View style={st.screen}>
      <ScreenHeader
        actions={author ? <IconButton icon="more" label={sr.more} onPress={() => setMenu(true)} /> : undefined}
      />
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: t.space.l, paddingTop: 0, paddingBottom: 140, gap: t.space.l }}
      >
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
        ) : r ? (
          <>
            <View style={st.top}>
              <ResourceTile title={r.title} iconUrl={r.iconUrl} size={64} />
              <View style={st.flex}>
                <Text variant="title2" accessibilityRole="header">
                  {r.title}
                  {!!r.version && (
                    <Text variant="subhead" color="ink3">
                      {`  ${r.version}`}
                    </Text>
                  )}
                </Text>
                {!!r.author && (
                  <Text variant="subhead" color="ink2">
                    {sr.by(r.author.name)}
                  </Text>
                )}
              </View>
            </View>
            {r.moderated && <Banner tone="warning" icon="time" text={sr.awaitingText} />}
            {!!r.tagLine && (
              <Text variant="body" color="ink2">
                {r.tagLine}
              </Text>
            )}
            <View
              accessible
              accessibilityLabel={[
                resourceStats(r.rating, r.downloads, r.lastUpdate).label,
                r.ratingCount !== undefined && sr.ratings(r.ratingCount),
              ]
                .filter(Boolean)
                .join(', ')}
            >
              <ResourceStats rating={r.rating} downloads={r.downloads} updated={r.lastUpdate} />
            </View>
            <Button
              title={sr.download}
              icon="down"
              block
              loading={download.isPending}
              onPress={() => download.mutate()}
            />
            {!!download.error && (
              <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
                {errorMessage(download.error)}
              </Text>
            )}
            <View style={st.row}>
              <Button
                variant="tonal"
                small
                icon={watched ? 'check' : 'watch'}
                title={watched ? sr.watching : sr.watch}
                accessibilityState={{ checked: !!watched }}
                loading={watch.isPending}
                onPress={() => {
                  if (!guardWrite()) return;
                  const next = !watched;
                  watch.mutate(next, { onSuccess: () => setWatched(next) });
                }}
              />
              {!own && (
                <Button
                  variant="tonal"
                  small
                  icon="star"
                  title={sr.rate}
                  onPress={() =>
                    guardWrite() && router.push({ pathname: '/resource-review', params: { id } } as unknown as Href)
                  }
                />
              )}
              {!!r.category && r.category.id > 0 && (
                <Chip
                  icon="list"
                  label={r.category.title}
                  onPress={() =>
                    router.push({
                      pathname: '/resources',
                      params: { category: r.category!.id, name: r.category!.title },
                    })
                  }
                />
              )}
            </View>
            {!!watch.error && (
              <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
                {`${sr.watchFailed} ${errorMessage(watch.error)}`}
              </Text>
            )}
            <PostContent blocks={blocks} />
            {(author || r.tabs.includes('Updates')) && <ResourceUpdates id={id} />}
            <ResourceReviews
              r={r}
              highlight={reviewId || undefined}
              onTargetLayout={(y) => {
                // Once: later layout passes (images loading above) must not pull the reader back.
                if (scrolled.current) return;
                scrolled.current = true;
                scroll.current?.scrollTo({ y: Math.max(0, y - t.space.l), animated: true });
              }}
            />
          </>
        ) : q.isError ? (
          <EmptyState
            icon="error"
            title={sr.loadResourceError}
            text={errorMessage(q.error)}
            action={s.common.retry}
            onAction={() => void q.refetch()}
          />
        ) : (
          <View style={st.skel}>
            <Skeleton width="70%" height={28} />
            <Skeleton width="90%" height={16} />
            <Skeleton height={54} radius={27} />
            <Skeleton width="95%" />
            <Skeleton width="80%" />
          </View>
        )}
      </ScrollView>
      <ActionSheet
        visible={menu}
        cancel={sr.post.cancel}
        onClose={() => setMenu(false)}
        actions={[
          { icon: 'edit', label: sr.post.update, run: () => void openUpdate('update') },
          { icon: 'up', label: sr.post.release, run: () => void openUpdate('version') },
        ]}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', gap: t.space.l },
  flex: { flex: 1, gap: t.space.xxs },
  skel: { gap: t.space.m },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
}));
