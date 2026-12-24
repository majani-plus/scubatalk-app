import { type Href, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { AccountStatusBanner } from './AccountStatusBanner';
import { SessionChecking } from './SessionChecking';
import { Linking, Platform, Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/sdk/session';
import { useUnreadConversations } from '@/features/messages/alerts';
import { sb } from '@/features/bookmarks/strings';
import { sMessages } from '@/features/messages/strings';
import { sp } from '@/features/profile/strings';
import { noteProblemReported, openStoreReviewPage } from '@/features/review/review';
import { Label } from '@/features/settings/account/AccountForm';
import { bugReportUrl, IDEA_URL } from '@/features/settings/appInfo';
import { ss } from '@/features/settings/strings';
import { su, SUPPORTER_FORUM } from '@/features/support/strings';
import { openSupport, useSupporter } from '@/features/support/support';
import { s, sa } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  ListGroup,
  MemberBadge,
  Row,
  TabTitle,
  Text,
  useTabBarSpace,
  useTabScrollToTop,
} from '@/ui';

export function MeScreen() {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const { loggedIn, checking, user } = useSession();
  const dmUnread = useUnreadConversations().count;
  const supporter = useSupporter();
  const tabSpace = useTabBarSpace();
  const list = useTabScrollToTop<ScrollViewInstance>();
  const me = loggedIn && user ? user : undefined;
  return (
    <ScrollView
      ref={list}
      style={st.screen}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{
        padding: t.space.l,
        paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + t.space.s,
        // Clear the floating Android tab bar.
        paddingBottom: tabSpace,
        gap: t.space.l,
      }}
    >
      <View style={st.titleRow}>
        <TabTitle title={s.tabs.me} />
      </View>
      <AccountStatusBanner />
      {me ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={[...(supporter.badges ?? []), sa.me.viewProfile(me.name)].filter(Boolean).join(', ')}
          onPress={() => router.push({ pathname: '/member/[id]', params: { id: me.id } })}
        >
          {({ pressed }) => (
            <Card style={[st.user, pressed && st.pressed]}>
              <Avatar name={me.name} url={me.avatarUrl} size={56} badges={supporter.badges} />
              <View style={[st.flex, st.name]}>
                <Text variant="title3">{me.name}</Text>
                {supporter.badges?.map((b) => (
                  <MemberBadge key={b} label={b} />
                ))}
              </View>
              <Icon name="chevron" size={14} color="iconMuted" />
            </Card>
          )}
        </Pressable>
      ) : checking ? (
        <SessionChecking />
      ) : (
        <View>
          <EmptyState icon="me" title={sa.me.guestTitle} text={sa.me.guestText} />
          <Button title={sa.me.login} block onPress={() => router.push('/login')} />
        </View>
      )}
      {supporter.canAsk && (
        <ListGroup>
          <Row title={su.title} subtitle={su.note} icon="star" chevron onPress={openSupport} />
        </ListGroup>
      )}
      {!!supporter.badge && (
        <Section label={su.yours}>
          <Row
            title={su.forum}
            icon="lock"
            chevron
            onPress={() => router.push({ pathname: '/forum/[id]', params: { id: SUPPORTER_FORUM, title: su.forum } })}
          />
          <Row title={su.adSettings} icon="block" chevron onPress={() => router.push('/account/preferences' as Href)} />
        </Section>
      )}
      {me && (
        <Section label={sa.me.yourActivity}>
          <Row
            icon="messages"
            title={sMessages.mine}
            subtitle={dmUnread ? sMessages.newCount(dmUnread) : undefined}
            unread={!!dmUnread}
            chevron
            onPress={() => router.push('/messages')}
          />
          <Row
            icon="forum"
            title={sp.postsAndThreads}
            chevron
            onPress={() => router.push({ pathname: '/member/[id]/activity', params: { id: me.id } })}
          />
          <Row title={sb.title} icon="bookmark" chevron onPress={() => router.push('/bookmarks')} />
          <Row
            icon="follow"
            title={sp.followers}
            chevron
            onPress={() => router.push({ pathname: '/member/[id]/followers', params: { id: me.id } })}
          />
          <Row
            icon="follow"
            title={sp.followingList}
            chevron
            onPress={() => router.push({ pathname: '/member/[id]/following', params: { id: me.id } })}
          />
          <Row
            icon="photo"
            title={sa.me.yourMedia}
            chevron
            onPress={() => router.push({ pathname: '/media', params: { member: me.id, name: me.name } })}
          />
          <Row
            icon="list"
            title={sa.me.yourResources}
            chevron
            onPress={() => router.push({ pathname: '/resources', params: { author: me.id, name: me.name } })}
          />
        </Section>
      )}
      <Section label={ss.section}>
        {me && (
          <Row
            title={ss.account}
            subtitle={ss.accountNote}
            icon="me"
            chevron
            onPress={() => router.push('/account' as Href)}
          />
        )}
        <Row
          title={ss.title}
          subtitle={ss.settingsNote}
          icon="settings"
          chevron
          onPress={() => router.push('/settings')}
        />
      </Section>
      <Section label={ss.help}>
        <Row
          title={ss.suggestIdea}
          subtitle={ss.feedbackBoard}
          icon="new"
          chevron
          onPress={() => WebBrowser.openBrowserAsync(IDEA_URL)}
        />
        <Row
          title={ss.reportProblem}
          icon="error"
          chevron
          onPress={() => {
            noteProblemReported();
            void WebBrowser.openBrowserAsync(bugReportUrl());
          }}
        />
        <Row
          title={ss.contact}
          subtitle={ss.email}
          icon="messages"
          chevron
          onPress={() => Linking.openURL(`mailto:${ss.email}`).catch(() => {})}
        />
        <Row title={ss.rate} icon="rate" chevron onPress={openStoreReviewPage} />
      </Section>
      <ListGroup>
        <Row title={ss.about} icon="info" chevron onPress={() => router.push('/about' as Href)} />
      </ListGroup>
      <Text variant="footnote" color="ink3" align="center">
        {s.unofficial}
      </Text>
    </ScrollView>
  );
}

/** A labelled list group, as on the Settings page. */
function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View>
      <Label text={label} />
      <ListGroup>{children}</ListGroup>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  user: { flexDirection: 'row', alignItems: 'center', gap: t.space.l },
  name: { gap: t.space.xs, alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
}));
