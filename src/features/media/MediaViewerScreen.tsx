import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type MediaComment, type MediaItem, parseContent } from 'scubatalk-client';
import { PostContent } from '@/features/content/PostContent';
import { ago, count, idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { ActionSheet, Avatar, Button, Chip, EmptyState, Icon, IconButton, Text } from '@/ui';
import { useDeleteMedia, useMediaItem, useToggleMediaReaction } from './queries';
import { sm } from './strings';

/** The photo stage is black in both themes, like every photo viewer. */
const STAGE = '#000';

/** One media item: full-bleed image, then author, reaction, comments and "Add a comment". */
export function MediaViewerScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const { loggedIn, user } = useSession();
  const q = useMediaItem(id);
  const m = q.data;
  // The page has no edit/delete permission flags; your own items are the ones the site lets you change.
  const own = !!m && !!user && m.author?.id === user.id;
  const [menu, setMenu] = useState(false);
  const del = useDeleteMedia(id);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const confirmDelete = () =>
    Alert.alert(sm.viewer.deleteTitle, sm.viewer.deleteText, [
      { text: s.common.cancel, style: 'cancel' },
      {
        text: sm.viewer.delete,
        style: 'destructive',
        onPress: () =>
          del.mutate(undefined, {
            onSuccess: close,
            onError: (e) => Alert.alert(sm.viewer.deleteFailed, errorMessage(e)),
          }),
      },
    ]);

  return (
    <View style={st.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={st.scroll}>
        <View style={[st.stage, { height: height * 0.55, paddingTop: insets.top + t.size.touchMin }]}>
          {m?.type === 'image' && m.imageUrl ? (
            <Image
              source={m.imageUrl}
              style={st.image}
              contentFit="contain"
              transition={150}
              accessible
              accessibilityLabel={m.title}
            />
          ) : m ? (
            <View style={st.fallback}>
              <Icon name="photo" color="onNavyMuted" size={40} />
              <Text variant="subhead" color="onNavy" align="center">
                {sm.viewer.notImage}
              </Text>
              <Button
                small
                variant="tonal"
                icon="external"
                title={sm.viewer.openInBrowser}
                onPress={() => void WebBrowser.openBrowserAsync(m.url)}
              />
            </View>
          ) : q.isPending ? (
            <ActivityIndicator color={t.colors.onNavy} />
          ) : null}
        </View>
        <View style={st.panel}>
          {m ? (
            <Details m={m} loggedIn={loggedIn} />
          ) : q.isError ? (
            <EmptyState
              icon="error"
              title={sm.viewer.loadError}
              text={errorMessage(q.error)}
              action={s.common.retry}
              onAction={() => void q.refetch()}
            />
          ) : null}
        </View>
      </ScrollView>
      {!!m && (!loggedIn || m.canComment) && (
        <View style={[st.footer, { paddingBottom: insets.bottom + t.space.s }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={loggedIn ? sm.viewer.addComment : sm.viewer.logInToComment}
            onPress={() =>
              loggedIn
                ? guardWrite() && router.push({ pathname: '/compose', params: { mode: 'media', id } })
                : router.push('/login')
            }
            style={({ pressed }) => [st.field, pressed && st.pressed]}
          >
            <Text color="ink3">{loggedIn ? sm.viewer.addComment : sm.viewer.logInToComment}</Text>
          </Pressable>
        </View>
      )}
      <View style={[st.bar, { top: insets.top + t.space.xs }]}>
        <IconButton icon="close" label={sm.viewer.close} onPress={close} />
        {!!m && (
          <View style={st.barEnd}>
            {own && <IconButton icon="more" label={sm.viewer.options} onPress={() => setMenu(true)} />}
            <IconButton
              icon="share"
              label={sm.viewer.share}
              onPress={() => void Share.share({ url: m.url, message: m.url })}
            />
          </View>
        )}
      </View>
      {own && (
        <ActionSheet
          visible={menu}
          onClose={() => setMenu(false)}
          cancel={s.common.cancel}
          actions={[
            {
              icon: 'edit',
              label: sm.viewer.edit,
              run: () => router.push({ pathname: '/media-edit', params: { id } } as unknown as Href),
            },
            { icon: 'close', label: sm.viewer.delete, destructive: true, run: confirmDelete },
          ]}
        />
      )}
    </View>
  );
}

function Details({ m, loggedIn }: { m: MediaItem; loggedIn: boolean }) {
  const st = useStyles();
  const react = useToggleMediaReaction(m.id);
  const description = useMemo(() => (m.descriptionHtml ? parseContent(m.descriptionHtml) : []), [m.descriptionHtml]);
  // Optimistic: while the toggle is in flight, show the state it is heading to.
  const mine = react.isPending ? (m.myReactionId ? undefined : 1) : m.myReactionId;
  const meta = [
    m.author?.name,
    m.category?.title,
    ago(m.date),
    m.views !== undefined && sm.viewer.views(count(m.views)),
  ]
    .filter(Boolean)
    .join(' · ');
  const label = mine ? (mine === 1 ? sm.viewer.liked : sm.viewer.reacted) : sm.viewer.like;
  return (
    <View style={st.details}>
      <View style={st.row}>
        <Avatar name={m.author?.name ?? '?'} url={m.author?.avatarUrl} size={44} />
        <View style={st.flex}>
          <Text variant="title3" accessibilityRole="header">
            {m.title}
          </Text>
          {!!meta && (
            <Text variant="subhead" color="ink2">
              {meta}
            </Text>
          )}
        </View>
      </View>
      {description.length > 0 && <PostContent blocks={description} />}
      <View style={st.chips}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: !!mine, busy: react.isPending }}
          accessibilityLabel={label}
          accessibilityHint={loggedIn ? sm.viewer.likeHint : sm.viewer.logInToReact}
          disabled={react.isPending}
          onPress={() => {
            if (!loggedIn) return router.push('/login');
            if (!guardWrite()) return;
            void Haptics.selectionAsync();
            react.mutate(m.myReactionId, {
              onError: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
            });
          }}
          style={[st.chip, mine ? st.chipMine : st.chipOff]}
        >
          <Icon name="like" filled={!!mine} size={16} color={mine ? 'onAction' : 'onContainer'} />
          <Text variant="subhead" weight="700" color={mine ? 'onAction' : 'onContainer'}>
            {label}
          </Text>
        </Pressable>
        <View style={[st.chip, st.chipOff]}>
          <Text variant="subhead" weight="700" color="onContainer">
            {sm.viewer.comments(m.comments.length)}
          </Text>
        </View>
        {/* Open the album or category this item sits in, as a gallery grid. */}
        {[
          m.album && { key: 'album', id: m.album.id, title: m.album.title },
          m.category && { key: 'category', id: m.category.id, title: m.category.title },
        ]
          .filter((x) => !!x && x.id > 0)
          .map(
            (x) =>
              x && (
                <Chip
                  key={x.key}
                  icon="photo"
                  label={x.title}
                  accessibilityHint={sm.viewer.openCollection}
                  onPress={() => router.push({ pathname: '/media', params: { [x.key]: x.id, name: x.title } })}
                />
              ),
          )}
      </View>
      {!!react.error && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {errorMessage(react.error)}
        </Text>
      )}
      {m.comments.map((c) => (
        <Comment key={c.id} c={c} />
      ))}
    </View>
  );
}

function Comment({ c }: { c: MediaComment }) {
  const st = useStyles();
  const blocks = useMemo(() => parseContent(c.html), [c.html]);
  return (
    <View style={st.row}>
      <Avatar name={c.author.name} url={c.author.avatarUrl} size={32} />
      <View style={st.flex}>
        <Text variant="subhead" color="ink3">
          <Text variant="subhead" weight="700" color="link">
            {c.author.name}
          </Text>
          {` · ${ago(c.date)}`}
        </Text>
        <PostContent blocks={blocks} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: STAGE },
  scroll: { flexGrow: 1 },
  stage: { alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  fallback: { alignItems: 'center', gap: t.space.m, padding: t.space.xxl },
  panel: {
    flexGrow: 1,
    backgroundColor: t.colors.surface,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
    padding: t.space.l,
    paddingTop: t.space.xxl,
  },
  details: { gap: t.space.l },
  row: { flexDirection: 'row', gap: t.space.m, alignItems: 'flex-start' },
  flex: { flex: 1, gap: t.space.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    minHeight: t.size.touchMin,
    paddingHorizontal: t.space.l,
    borderRadius: t.radius.chip,
  },
  chipMine: { backgroundColor: t.colors.action },
  chipOff: { backgroundColor: t.colors.container },
  footer: { backgroundColor: t.colors.surface, paddingHorizontal: t.space.l, paddingTop: t.space.s },
  field: {
    minHeight: t.size.buttonHeight,
    justifyContent: 'center',
    paddingHorizontal: t.space.xl,
    borderRadius: t.radius.chip,
    backgroundColor: t.colors.fill,
  },
  pressed: { opacity: 0.7 },
  barEnd: { flexDirection: 'row', gap: t.space.s },
  bar: {
    position: 'absolute',
    left: t.space.l,
    right: t.space.l,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
}));
