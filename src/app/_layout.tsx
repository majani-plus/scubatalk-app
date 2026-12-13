import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ONBOARDED } from '@/features/account/OnboardingScreen';
import { pushAvailable, pushUrl, syncPushToken } from '@/features/push/push';
import { KillSwitchGate } from '@/features/states/KillSwitchGate';
import { OfflineBanner } from '@/features/states/OfflineBanner';
import { appPathFor } from '@/lib/siteLinks';
import { storage } from '@/services/storage';
import { db } from '@/sdk/client';
import { persistOptions, queryClient } from '@/sdk/query';
import { initSentry } from '@/services/sentry';
import { restoreAppearance, useTheme } from '@/theme';

restoreAppearance();
initSentry();

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const t = useTheme();
  useDevRunHook();
  useChallengeSheet();
  usePushRouting();
  useEffect(() => {
    // First launch shows onboarding once; returning members (or a remembered session) skip it.
    if (!storage.getBoolean(ONBOARDED) && !storage.getString('session.lastUser') && !hasDevRun())
      setTimeout(() => router.push('/onboarding'), 0);
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <KillSwitchGate>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg } }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
              <Stack.Screen name="thread/[id]" />
              <Stack.Screen name="login" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="two-step" options={{ presentation: 'fullScreenModal' }} />
              {/* Page sheets, not formSheet: formSheet breaks flex layout and keyboard avoidance (spike). */}
              {/* The composer draws its own sheet over the screen behind (thread stays visible). */}
              <Stack.Screen
                name="compose"
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen name="report" options={{ presentation: 'modal' }} />
              <Stack.Screen name="thread-edit" options={{ presentation: 'modal' }} />
              <Stack.Screen name="conversation-edit" options={{ presentation: 'modal' }} />
              <Stack.Screen name="media-upload" options={{ presentation: 'modal' }} />
              <Stack.Screen name="media-edit" options={{ presentation: 'modal' }} />
              <Stack.Screen name="resource-review" options={{ presentation: 'modal' }} />
              <Stack.Screen name="resource-update" options={{ presentation: 'modal' }} />
              <Stack.Screen name="web" options={{ presentation: 'modal' }} />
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
    if (!pushAvailable()) return;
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
