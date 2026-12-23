import { Tabs } from 'expo-router/js-tabs';
import { NativeTabs } from 'expo-router/native-tabs';
import type { ColorValue } from 'react-native';
import { Platform, StyleSheet, View } from 'react-native';
import { useSupporter } from '@/features/support/support';
import { useSession, useVisitorPolling } from '@/sdk/session';
import { s } from '@/strings';
import { useTheme } from '@/theme';
import { FloatingTabBar, Icon, type IconName, SupporterStar } from '@/ui';

/**
 * iOS: the system (Liquid Glass) NativeTabs bar, light or dark with the system, so the selected item
 * uses the navy tint (link blue in dark mode). Android: JS tabs with our floating pill bar
 * (`FloatingTabBar`), drawn over the content; screens clear it with `useTabBarSpace()`.
 */
export default function TabsLayout() {
  const { visitor } = useSession();
  useVisitorPolling();
  const alerts = visitor.alertsUnviewed + visitor.conversationsUnread;
  const supporter = !!useSupporter().badge;
  const Bar = Platform.OS === 'ios' ? IosTabs : AndroidTabs;
  return <Bar alerts={alerts} supporter={supporter} />;
}

type BarProps = { alerts: number /** The member supports ScubaBoard: the Me tab shows it. */; supporter: boolean };

function IosTabs({ alerts, supporter }: BarProps) {
  const t = useTheme();
  const accent = t.scheme === 'dark' ? t.colors.link : t.colors.navy;
  return (
    <NativeTabs
      minimizeBehavior="onScrollDown"
      badgeBackgroundColor={t.colors.badge}
      tintColor={accent}
      iconColor={{ default: t.colors.ink3, selected: accent }}
      labelStyle={{
        default: { color: t.colors.ink3 },
        selected: { color: accent, fontWeight: '700' },
      }}
    >
      <NativeTabs.Trigger name="(feed)">
        <NativeTabs.Trigger.Icon sf={{ default: 'newspaper', selected: 'newspaper.fill' }} md="dynamic_feed" />
        <NativeTabs.Trigger.Label>{s.tabs.feed}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(forums)">
        <NativeTabs.Trigger.Icon
          sf={{
            default: 'bubble.left.and.bubble.right',
            selected: 'bubble.left.and.bubble.right.fill',
          }}
          md="forum"
        />
        <NativeTabs.Trigger.Label>{s.tabs.forums}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(search)">
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>{s.tabs.search}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(alerts)">
        <NativeTabs.Trigger.Icon sf={{ default: 'bell', selected: 'bell.fill' }} md="notifications" />
        <NativeTabs.Trigger.Label>{s.tabs.alerts}</NativeTabs.Trigger.Label>
        {alerts > 0 && <NativeTabs.Trigger.Badge>{String(alerts)}</NativeTabs.Trigger.Badge>}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(me)">
        <NativeTabs.Trigger.Icon
          sf={
            supporter
              ? { default: 'star.circle', selected: 'star.circle.fill' }
              : { default: 'person', selected: 'person.fill' }
          }
          md="person"
        />
        <NativeTabs.Trigger.Label>{s.tabs.me}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function icon(name: IconName) {
  return function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Icon name={name} filled={focused} color={color} />;
  };
}

function supporterIcon(p: { focused: boolean; color: ColorValue }) {
  return (
    <View>
      <Icon name="me" filled={p.focused} color={p.color} />
      <View style={styles.star}>
        <SupporterStar size={13} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ star: { position: 'absolute', right: -5, bottom: -2 } });

/** Screen order sets the tab order; the first (Feed) is the initial tab. */
function AndroidTabs({ alerts, supporter }: BarProps) {
  const t = useTheme();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: t.colors.bg },
      }}
    >
      <Tabs.Screen name="(feed)" options={{ title: s.tabs.feed, tabBarIcon: icon('feed') }} />
      <Tabs.Screen name="(forums)" options={{ title: s.tabs.forums, tabBarIcon: icon('forums') }} />
      <Tabs.Screen name="(search)" options={{ title: s.tabs.search, tabBarIcon: icon('search') }} />
      <Tabs.Screen
        name="(alerts)"
        options={{
          title: s.tabs.alerts,
          tabBarIcon: icon('alerts'),
          tabBarBadge: alerts > 0 ? alerts : undefined,
          tabBarAccessibilityLabel:
            alerts > 0 ? `${s.tabs.alerts}, ${alerts} ${s.common.unread.toLowerCase()}` : undefined,
        }}
      />
      <Tabs.Screen name="(me)" options={{ title: s.tabs.me, tabBarIcon: supporter ? supporterIcon : icon('me') }} />
    </Tabs>
  );
}
