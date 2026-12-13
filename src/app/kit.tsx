// Dev-only kit gallery: every primitive in light/dark at the current text size.
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setAppearance, useTheme } from '@/theme';
import {
  Avatar,
  Banner,
  Button,
  Card,
  Chip,
  CountPill,
  EmptyState,
  FloatingButton,
  IconButton,
  ListGroup,
  PrefixChip,
  Row,
  SectionHeader,
  SegmentedTabs,
  Skeleton,
  Text,
  TextField,
  UnreadDot,
} from '@/ui';

export default function KitRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Kit />;
}

function Kit() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { y } = useLocalSearchParams<{ y?: string }>();
  const [seg, setSeg] = useState<'unread' | 'watched' | 'all' | 'media'>('unread');
  return (
    <ScrollView
      contentOffset={{ x: 0, y: Number(y ?? 0) }}
      style={{ backgroundColor: t.colors.bg }}
      contentContainerStyle={{
        padding: t.space.l,
        paddingTop: insets.top + t.space.l,
        gap: t.space.l,
        paddingBottom: 120,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.s }}>
        <Text variant="largeTitle" accessibilityRole="header" style={{ flex: 1 }}>
          Kit
        </Text>
        <IconButton icon="messages" label="Messages" badge={2} />
        <IconButton icon="markRead" label="Mark all read" />
      </View>
      <View style={{ flexDirection: 'row', gap: t.space.s }}>
        <Button small variant="tonal" title="Light" onPress={() => setAppearance('light')} />
        <Button small variant="tonal" title="Dark" onPress={() => setAppearance('dark')} />
        <Button small variant="plain" title="System" onPress={() => setAppearance('system')} />
      </View>
      <Text variant="title2">Is 50% a reasonable deco gas for a 45 m dive?</Text>
      <Text variant="body">
        Planning my first 45 m dives on 21/35. Is 50% enough for the stops, or should I carry oxygen for 6 m as well?
      </Text>
      <Text variant="footnote" color="ink2">
        marlin_mike · 2h ·{' '}
        <Text variant="footnote" color="actionText" tabular>
          14 replies
        </Text>
      </Text>
      <Button title="Log in" block />
      <Button title="Browse as guest" variant="tonal" block />
      <Button title="Create an account" variant="plain" icon="external" />
      <View style={{ flexDirection: 'row', gap: t.space.s, flexWrap: 'wrap', alignItems: 'center' }}>
        <Chip label="Latest activity" strong icon="sort" />
        <Chip label="Unread" selected />
        <Chip label="Questions" />
        <Chip label="Technical Diving" removable selected />
        <PrefixChip label="Question" />
        <PrefixChip label="Answered:" />
        <CountPill count={12} />
        <UnreadDot />
      </View>
      <SegmentedTabs
        value={seg}
        onChange={setSeg}
        options={[
          { value: 'unread', label: 'Unread' },
          { value: 'watched', label: 'Watched' },
          { value: 'all', label: 'All new' },
          { value: 'media', label: 'Media' },
        ]}
      />
      <SectionHeader title="Explore Diving" detail="9 forums" />
      <ListGroup>
        <Row
          icon="forum"
          unread
          title="Basic Scuba"
          subtitle="Ears won't clear below 6 m · ocean_dan · 4m"
          trailing={<CountPill count={4} />}
          chevron
          onPress={() => {}}
          a11yExtra="4 unread"
        />
        <Row
          icon="forum"
          title="Advanced Scuba"
          subtitle="Night dive light: primary vs backup · kelpie"
          chevron
          onPress={() => {}}
        />
      </ListGroup>
      <Card post>
        <View style={{ flexDirection: 'row', gap: t.space.m, alignItems: 'center' }}>
          <Avatar name="marlin_mike" size={t.size.avatarLg} online />
          <View style={{ flex: 1 }}>
            <Text variant="headline" color="link">
              marlin_mike
            </Text>
            <Text variant="footnote" color="ink2">
              Contributor · 200–499 dives
            </Text>
          </View>
          <Text variant="footnote" color="ink3" tabular>
            #1
          </Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: t.space.s, marginTop: t.space.m }}>
          <IconButton icon="react" label="React" tone="fill" />
          <IconButton icon="reply" label="Reply" tone="fill" />
        </View>
      </Card>
      <View style={{ flexDirection: 'row', gap: t.space.s }}>
        {['deepstop_dave', 'kelpie', 'Pisa', 'ocean_dan', 'reefwalker', 'Zed'].map((n) => (
          <Avatar key={n} name={n} />
        ))}
      </View>
      <TextField label="Username or email" placeholder="you@example.com" autoCapitalize="none" />
      <TextField label="Password" secret error="Incorrect password. Please try again." />
      <Banner icon="offline" text="You're offline. Showing saved posts." action="Retry" onAction={() => {}} />
      <Banner tone="warning" icon="time" text="ScubaBoard asks you to wait 28 seconds between posts." />
      <View style={{ gap: t.space.s }}>
        <Skeleton width="60%" height={18} />
        <Skeleton />
        <Skeleton width="80%" />
      </View>
      <EmptyState
        title="You're all caught up"
        text="New replies in threads you watch show up here."
        action="Browse forums"
        onAction={() => {}}
      />
      <FloatingButton title="New thread" onPress={() => {}} />
    </ScrollView>
  );
}
