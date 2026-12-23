import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { type Href, router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ONBOARDED } from '@/features/account/OnboardingScreen';
import { startReviewTracking } from '@/features/review/review';
import { DEMO } from '@/features/demo/flag';
import { checkWhatsNew } from '@/features/whatsnew/whatsNew';
import { pushAvailable, pushUrl, syncPushToken } from '@/features/push/push';
import { KillSwitchGate } from '@/features/states/KillSwitchGate';
import { OfflineBanner } from '@/features/states/OfflineBanner';
import { applyNetworkPrefs } from '@/lib/network';
import { appPathFor } from '@/lib/siteLinks';
import { storage } from '@/services/storage';
import { db } from '@/sdk/client';
import { persistOptions, queryClient } from '@/sdk/query';
import { initSentry } from '@/services/sentry';
import { restoreAppearance, useTheme } from '@/theme';

restoreAppearance();
applyNetworkPrefs();
initSentry();
startReviewTracking();

export const unstable_settings = { anchor: '(tabs)' };

const SHEET_ROUTES = [
  'report',
  'thread-edit',
  'conversation-edit',
  'media-upload',
  'media-edit',
  'resource-review',
  'resource-update',
  'web',
  'whats-new',
  'support',
];
/** The sheet slides itself in and out; the route only fades (its own `router.back()` pops). */
const sheetRoute = {
  presentation: 'transparentModal',
  animation: 'fade',
  contentStyle: { backgroundColor: 'transparent' },
} as const;

export default function RootLayout() {
  const t = useTheme();
  useDevRunHook();
  useChallengeSheet();
  usePushRouting();
  useEffect(() => {
    // First launch shows onboarding once; returning members (or a remembered session) skip it.
    if (DEMO || hasDevRun()) return;
    // What's New after an update; also records a fresh install's version, so it never shows there.
    const whatsNew = checkWhatsNew();
    if (!storage.getBoolean(ONBOARDED) && !storage.getString('session.lastUser'))
      setTimeout(() => router.push('/onboarding'), 0);
    // A moment after launch, once the first screen is up, so it doesn't race the tabs or a push tap.
    else if (whatsNew) setTimeout(() => router.push('/whats-new' as Href), 800);
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Status bar icons follow the app's light/dark choice (Settings can override the system). */}
      <StatusBar style="auto" />
      <KeyboardProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <KillSwitchGate>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="thread/[id]" />
              <Stack.Screen name="login" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="two-step" options={{ presentation: 'fullScreenModal' }} />
              {/* The composer draws its own sheet over the screen behind (thread stays visible). */}
              <Stack.Screen
                name="compose"
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              {/* Sheets, not full-screen modals: each route draws ui/RouteSheet over the screen behind. */}
              {SHEET_ROUTES.map((name) => (
                <Stack.Screen key={name} name={name} options={sheetRoute} />
              ))}
              <Stack.Screen name="session-expired" options={{ presentation: 'transparentModal', animation: 'fade' }} />
              <Stack.Screen name="media/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
            </Stack>
          </KillSwitchGate>
          <OfflineOverlay />
        </PersistQueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/** A Cloudflare check blocked a request: offer ScubaBoard's page in the shared-cookie web sheet, once per launch. */
function useChallengeSheet() {
  useEffect(() => {
    let shown = false;
    return db.on('error', (e) => {
      if (e.code !== 'CHALLENGE' || shown) return;
      shown = true;
      router.push({ pathname: '/web', params: { purpose: 'captcha' } });
    });
  }, []);
}

/** Push: refresh the relay registration once per launch; show alerts in the foreground; open taps in-app. */
function usePushRouting() {
  useEffect(() => {
    // Demo mode stays offline: no relay, and no real account's registration touched.
    if (DEMO || !pushAvailable()) return;
    void syncPushToken().catch(() => {});
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const open = (r: Notifications.NotificationResponse | null) => {
      const url = r && pushUrl(r);
      const path = url && appPathFor(url);
      if (path) router.push(path as never);
    };
    void Notifications.getLastNotificationResponseAsync()
      .then(open)
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);
}

/** Offline notice floats under the status bar on every screen; cached content stays visible. */
function OfflineOverlay() {
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + 56, left: 16, right: 16 }}>
      <OfflineBanner />
    </View>
  );
}

const hasDevRun = () => __DEV__ && new File(Paths.document, 'spike-run.txt').exists;

/** Dev only: automated runs drop `spike-run.txt` in the sandbox to open a dev screen or a path. */
function useDevRunHook() {
  useEffect(() => {
    if (!__DEV__) return;
    const f = new File(Paths.document, 'spike-run.txt');
    if (!f.exists) return;
    const run = f.textSync().trim();
    f.delete();
    const go = () => {
      if (run.startsWith('/')) router.push(run as never);
      else if (run.startsWith('kit')) router.push({ pathname: '/kit', params: { y: run.slice(3) || '0' } });
      else router.push({ pathname: '/spike', params: { run } });
    };
    setTimeout(go, 300);
  }, []);
}
