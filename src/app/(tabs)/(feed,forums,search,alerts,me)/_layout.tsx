import { Stack } from 'expo-router';

// One stack per tab. Shared routes (forum, member, messages, …) exist inside every tab, so a forum
// opened from Search stays in the Search tab. Each tab group anchors at its own root screen; keys are
// the bare group names. Feed's root (`index`, i.e. `/`) lives only in `(feed)/index.tsx`: shared here,
// a cold start on `/` matched every group and Expo Router picked the alphabetically first, (alerts).
export const unstable_settings = {
  anchor: 'index',
  forums: { anchor: 'forums' },
  search: { anchor: 'search' },
  alerts: { anchor: 'alerts' },
  me: { anchor: 'me' },
};

export default function TabStack() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
