import { type Href, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useContentFilters } from '@/features/safety/filters';
import type { Member } from 'scubatalk-sdk';
import { ago, count, idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  ActionSheet,
  Avatar,
  Banner,
  Button,
  Card,
  EmptyState,
  IconButton,
  ListGroup,
  Row,
  ScreenHeader,
  SectionHeader,
  Skeleton,
  Text,
  useTabBarSpace,
  MemberBadge,
  supporterBadge,
} from '@/ui';
import { diveFields, splitAgencies } from './dive';
import { ProfileIcon } from './ProfileIcon';
import { blockMember, useFollowMutation, useIsFollowing, useMember, useMemberAbout } from './queries';
import { sp } from './strings';

const AVATAR = 104;
const BUBBLE = 220;

export function ProfileScreen() {
  const t = useTheme();
  const st = useStyles();
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const { user, loggedIn } = useSession();
  const own = !!user && user.id === id;
  const q = useMember(id);
  const m = q.data;
  const about = useMemberAbout(id, loggedIn);
  const dive = diveFields(about.data?.fields ?? {});
  const [menu, setMenu] = useState(false);
  const blocked = useContentFilters().isBlocked(id);

  const tabSpace = useTabBarSpace();
  return (
    <ScrollView style={st.screen} contentContainerStyle={[st.content, { paddingBottom: tabSpace }]}>
      <View style={st.banner}>
        {/* Decorative bubbles, as in the design. */}
        <View style={st.bubbleBig} />
        <View style={st.bubbleSmall} />
        <ScreenHeader
          actions={
            !own && loggedIn && !!m && <IconButton icon="more" label={sp.memberMenu} onPress={() => setMenu(true)} />
          }
        />
      </View>
      <View style={st.body}>
        <View style={st.avatarRing}>
          <Avatar name={m?.name ?? ''} url={m?.avatarUrl} size={AVATAR} supporter={!!supporterBadge(m?.badges)} />
        </View>

        {q.isError && !m ? (
          <EmptyState
            icon="error"
            title={sp.loadError}
            text={errorMessage(q.error)}
            action={s.common.retry}
            onAction={() => q.refetch()}
          />
        ) : !m ? (
          <View style={{ gap: t.space.m }}>
            <Skeleton width="60%" height={28} />
            <Skeleton width="80%" />
            <Skeleton height={72} radius={t.radius.card} />
          </View>
        ) : (
          <>
            <Identity m={m} />
            {own ? (
              <View style={st.actions}>
                <Button
                  variant="tonal"
                  icon="edit"
                  title={sp.editProfile}
                  style={st.grow}
                  onPress={() => router.push('/account/profile' as Href)}
                />
                <Button
                  variant="tonal"
                  icon="bookmark"
                  title={sp.bookmarks}
                  style={st.grow}
                  onPress={() => router.push('/bookmarks')}
                />
              </View>
            ) : loggedIn ? (
              <MemberActions m={m} />
            ) : (
              <View style={st.actions}>
                <Button variant="tonal" title={sp.login} style={st.grow} onPress={() => router.push('/login')} />
                <Text variant="footnote" color="ink2" style={st.full}>
                  {sp.loginHint}
                </Text>
              </View>
            )}
            <Stats m={m} />
            {dive.length > 0 && (
              <Card style={st.dive}>
                {dive.map((f) => (
                  <View key={f.label} style={st.field} accessible accessibilityLabel={`${f.label}: ${f.value}`}>
                    <View style={st.fieldIcon}>
                      <ProfileIcon name={f.kind} size={18} />
                    </View>
                    <View style={st.shrink}>
                      <Text variant="footnote" color="ink2">
                        {f.label}
                      </Text>
                      {f.kind === 'agency' ? (
                        <View style={st.badges}>
                          {splitAgencies(f.value).map((a) => (
                            <View key={a} style={st.badge}>
                              <Text variant="footnote" weight="700" color="onContainer">
                                {a}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : (
                        <Text variant="subhead" weight="600">
                          {f.value}
                        </Text>
                      )}
                    </View>
                  </View>
                ))}
              </Card>
            )}
            <View>
              <SectionHeader title={sp.activity} />
              <ListGroup>
                <Row
                  icon="forum"
                  title={sp.postsAndThreads}
                  chevron
                  // Typed routes regenerate when Metro runs; this route is new.
                  onPress={() => router.push({ pathname: '/member/[id]/activity', params: { id } })}
                />
                <Row
                  icon="follow"
                  title={sp.followers}
                  chevron
                  onPress={() => router.push({ pathname: '/member/[id]/followers', params: { id } })}
                />
                <Row
                  icon="follow"
                  title={sp.followingList}
                  chevron
                  onPress={() => router.push({ pathname: '/member/[id]/following', params: { id } })}
                />
                <Row
                  icon="photo"
                  title={sp.media}
                  chevron
                  onPress={() => router.push({ pathname: '/media', params: { member: id, name: m.name } })}
                />
                {loggedIn && (
                  <Row
                    icon="list"
                    title={sp.resources}
                    chevron
                    onPress={() => router.push({ pathname: '/resources', params: { author: id, name: m.name } })}
                  />
                )}
              </ListGroup>
            </View>
          </>
        )}
      </View>
      {!!m && (
        <ActionSheet
          visible={menu}
          onClose={() => setMenu(false)}
          cancel={s.common.cancel}
          actions={[
            {
              icon: 'block',
              label: blocked ? sp.unblock(m.name) : sp.block(m.name),
              destructive: !blocked,
              run: () =>
                blockMember(m, !blocked).catch((e) =>
                  Alert.alert(blocked ? sp.unblockFailed : sp.blockFailed, errorMessage(e)),
                ),
            },
            {
              icon: 'report',
              label: sp.report,
              destructive: true,
              run: () => router.push({ pathname: '/report', params: { member: id } }),
            },
          ]}
        />
      )}
    </ScrollView>
  );
}

/** Name, user title as a pill, then location and join year. Everything wraps at large text sizes. */
function Identity({ m }: { m: Member }) {
  const st = useStyles();
  const joined = m.joined && new Date(m.joined * 1000).getFullYear();
  return (
    <View style={st.identity}>
      <Text variant="title1" accessibilityRole="header">
        {m.name}
      </Text>
      {!!m.badges?.length && (
        <View style={st.badges}>
          {m.badges.map((b) => (
            <MemberBadge key={b} label={b} />
          ))}
        </View>
      )}
      {/* Some titles repeat the badge. */}
      {!!m.title && !m.badges?.includes(m.title) && (
        <View style={st.titlePill}>
          <Text variant="footnote" weight="700" color="onContainer">
            {m.title}
          </Text>
        </View>
      )}
      {(!!m.location || !!joined) && (
        <View style={st.meta}>
          {!!m.location && (
            <View style={st.metaItem} accessible accessibilityLabel={`${sp.location}: ${m.location}`}>
              <ProfileIcon name="location" size={16} />
              <Text variant="subhead" color="ink2" style={st.shrink}>
                {m.location}
              </Text>
            </View>
          )}
          {!!joined && (
            <View style={st.metaItem}>
              <ProfileIcon name="joined" size={16} />
              <Text variant="subhead" color="ink2" style={st.shrink}>
                {sp.joined(joined)}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

/** Compact stat chips; the value is bold, and each chip wraps to the next line rather than clipping. */
function Stats({ m }: { m: Member }) {
  const st = useStyles();
  const stats = [
    m.messages !== undefined && { key: 'm', bold: count(m.messages), rest: sp.messages },
    m.reactionScore !== undefined && { key: 'r', bold: count(m.reactionScore), rest: sp.reactions },
    !!m.lastSeen && { key: 's', bold: ago(m.lastSeen), rest: sp.lastSeen, labelFirst: true },
  ].filter((x) => x !== false);
  if (!stats.length) return null;
  return (
    <View style={st.stats}>
      {stats.map((x) => (
        <View key={x.key} style={st.stat} accessible accessibilityLabel={`${x.rest}: ${x.bold}`}>
          <Text variant="subhead" color="ink2">
            {'labelFirst' in x && `${x.rest} `}
            <Text variant="subhead" weight="700" color="ink" tabular>
              {x.bold}
            </Text>
            {!('labelFirst' in x) && ` ${x.rest}`}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Follow / Following (optimistic, rolled back on failure) and Message, for other members' profiles. */
function MemberActions({ m }: { m: Member }) {
  const st = useStyles();
  const listed = useIsFollowing(m.id, true);
  const [override, setOverride] = useState<boolean>();
  const follow = useFollowMutation(m.id);
  const following = override ?? listed ?? false;

  const toggle = () => {
    if (!guardWrite()) return;
    const before = override;
    const next = !following;
    setOverride(next);
    follow.mutate(next, { onError: () => setOverride(before === undefined ? !next : before) });
  };

  return (
    <View style={st.actions}>
      <Button
        variant={following ? 'tonal' : 'navy'}
        icon={following ? 'check' : 'follow'}
        title={following ? sp.following : sp.follow}
        disabled={follow.isPending}
        style={st.grow}
        onPress={toggle}
      />
      {m.canMessage && (
        <Button
          variant="tonal"
          icon="messages"
          title={sp.message}
          style={st.grow}
          onPress={() => guardWrite() && router.push({ pathname: '/compose', params: { mode: 'newdm', to: m.name } })}
        />
      )}
      {follow.isError && (
        <View style={st.full}>
          <Banner tone="warning" icon="error" text={sp.followError} />
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  content: { paddingBottom: t.space.huge },
  banner: { backgroundColor: t.colors.navy, paddingBottom: AVATAR / 2 + t.space.xxl, overflow: 'hidden' },
  bubbleBig: {
    position: 'absolute',
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    top: -BUBBLE / 3,
    right: -BUBBLE / 4,
    backgroundColor: t.colors.harbour,
  },
  bubbleSmall: {
    position: 'absolute',
    width: t.space.xxl,
    height: t.space.xxl,
    borderRadius: t.space.xxl / 2,
    bottom: t.space.xl,
    right: BUBBLE / 2,
    backgroundColor: t.colors.harbour,
  },
  body: { paddingHorizontal: t.space.l, gap: t.space.l },
  avatarRing: {
    alignSelf: 'flex-start',
    padding: t.space.xs,
    borderRadius: 999,
    backgroundColor: t.colors.bg,
    marginTop: -(AVATAR / 2 + t.space.xs),
  },
  identity: { gap: t.space.s },
  titlePill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: t.colors.container,
    borderRadius: t.radius.chip,
    paddingHorizontal: t.space.m,
    paddingVertical: t.space.xs,
  },
  meta: { flexDirection: 'row', flexWrap: 'wrap', columnGap: t.space.l, rowGap: t.space.xs },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: t.space.xs, maxWidth: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.m },
  grow: { flexGrow: 1, flexBasis: 140 },
  full: { flexBasis: '100%' },
  shrink: { flexShrink: 1, minWidth: 0 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  stat: {
    maxWidth: '100%',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.chip,
    paddingHorizontal: t.space.m,
    paddingVertical: t.space.s,
    ...t.elevation.card,
  },
  dive: { gap: t.space.l },
  field: { flexDirection: 'row', alignItems: 'flex-start', gap: t.space.m },
  fieldIcon: {
    width: t.size.iconTile,
    alignItems: 'center',
    paddingTop: t.space.xxs,
  },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.xs, marginTop: t.space.xs },
  badge: {
    maxWidth: '100%',
    backgroundColor: t.colors.container,
    borderRadius: t.radius.chip,
    paddingHorizontal: t.space.m,
    paddingVertical: t.space.xxs,
  },
}));
