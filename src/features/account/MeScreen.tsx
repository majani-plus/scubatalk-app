import { router } from 'expo-router';
import { AccountStatusBanner } from './AccountStatusBanner';
import { SessionChecking } from './SessionChecking';
import { Platform, ScrollView, type ScrollViewInstance, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/sdk/session';
import { sb } from '@/features/bookmarks/strings';
import { sm } from '@/features/media/strings';
import { sp } from '@/features/profile/strings';
import { sr } from '@/features/resources/strings';
import { ss } from '@/features/settings/strings';
import { s, sa } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ListGroup,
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
  const tabSpace = useTabBarSpace();
  const list = useTabScrollToTop<ScrollViewInstance>();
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
      {loggedIn && user ? (
        <>
          <Card style={st.user}>
            <Avatar name={user.name} url={user.avatarUrl} size={56} />
            <Text variant="title3" style={st.flex}>
              {user.name}
            </Text>
          </Card>
          <Button
            variant="tonal"
            title={sp.viewProfile}
            icon="me"
            onPress={() => router.push({ pathname: '/member/[id]', params: { id: user.id } })}
          />
        </>
      ) : checking ? (
        <SessionChecking />
      ) : (
        <View>
          <EmptyState icon="me" title={sa.me.guestTitle} text={sa.me.guestText} />
          <Button title={sa.me.login} block onPress={() => router.push('/login')} />
        </View>
      )}
      <ListGroup>
        {loggedIn && <Row title={sb.title} icon="bookmark" chevron onPress={() => router.push('/bookmarks')} />}
        <Row title={sm.entry} icon="photo" chevron onPress={() => router.push('/media')} />
        <Row title={sr.title} icon="list" chevron onPress={() => router.push('/resources')} />
        <Row title={ss.title} icon="settings" chevron onPress={() => router.push('/settings')} />
      </ListGroup>
      <Text variant="footnote" color="ink3" align="center">
        {s.unofficial}
      </Text>
    </ScrollView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  user: { flexDirection: 'row', alignItems: 'center', gap: t.space.l },
}));
