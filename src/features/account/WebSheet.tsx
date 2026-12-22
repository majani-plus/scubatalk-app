import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { WebView } from 'react-native-webview';
import { useWebViewReady } from '@/lib/network';
import { isSite } from '@/lib/sitePage';
import { db, USER_AGENT } from '@/sdk/client';
import { queryClient } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Button, Icon, SheetGrab, Text, useSheetClose } from '@/ui';
import { afterLogin, signUpLinkEnabled } from './auth';

type Purpose = 'signup' | 'reset' | 'captcha' | 'browse';
const copy: Record<Purpose, string> = {
  browse: '',
  signup: 'You are creating your account on ScubaBoard itself. The app logs you in when you finish.',
  reset: 'Reset your password on ScubaBoard, then log in to the app with the new one.',
  captcha: 'ScubaBoard wants to check this device is a person. Finish the check, then the app carries on.',
};

/**
 * ScubaBoard's own pages in an in-app web view that shares the app's cookies (and User-Agent, so a
 * Cloudflare clearance applies to the app's requests too). Only scubaboard.com pages load here.
 */
export function WebSheet() {
  const t = useTheme();
  const sty = useStyles();
  const close = useSheetClose();
  const p = useLocalSearchParams<{ purpose?: Purpose; url?: string }>();
  const purpose: Purpose = p.purpose ?? 'captcha';
  const start =
    purpose === 'signup' ? db.auth.registerUrl : purpose === 'reset' ? db.auth.lostPasswordUrl : `${db.baseUrl}/`;
  // A caller-supplied URL is only honoured on the site itself.
  const url = p.url && isSite(p.url) ? p.url : start;
  const [loading, setLoading] = useState(true);
  const webReady = useWebViewReady();
  const [host, setHost] = useState(hostOf(url));
  const finished = useRef(false);

  const finish = async (webUrl: string) => {
    if (finished.current) return;
    if (purpose === 'signup' && db.auth.isWebAuthDone(webUrl)) {
      finished.current = true;
      try {
        await db.auth.adoptSession();
        afterLogin();
      } catch {
        // Not logged in after all; leave the sheet open.
        finished.current = false;
        return;
      }
      router.back();
    }
  };

  return (
    <View style={sty.screen}>
      <SheetGrab>
        <View style={sty.top}>
          <Icon name="lock" size={14} color="success" />
          <Text variant="subhead" weight="600" style={sty.flex} numberOfLines={1}>
            {host}
          </Text>
          <Button
            small
            variant="plain"
            title="Done"
            onPress={async () => {
              if (purpose === 'captcha') await queryClient.refetchQueries({ type: 'active', stale: true });
              close();
            }}
          />
        </View>
      </SheetGrab>
      {!!copy[purpose] && (
        <Text variant="footnote" color="ink2" style={sty.explain}>
          {copy[purpose]}
        </Text>
      )}
      {webReady && (
        <WebView
          source={{ uri: url }}
          userAgent={USER_AGENT}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled={false}
          originWhitelist={['https://*']}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(r) => {
            // Browsing: a link off ScubaBoard opens in the system browser instead.
            if (purpose === 'browse' && r.isTopFrame !== false && !isSite(r.url) && /^https?:/.test(r.url)) {
              void WebBrowser.openBrowserAsync(r.url);
              return false;
            }
            return (
              // Top-level pages: scubaboard.com only, minus sign-up in store builds (account-deletion rules). Cloudflare's check may load only inside a frame.
              (isSite(r.url) && (signUpLinkEnabled || !/\/register(\/|$|\?)/.test(new URL(r.url).pathname))) ||
              (r.isTopFrame === false && hostOf(r.url) === 'challenges.cloudflare.com')
            );
          }}
          onLoadEnd={() => setLoading(false)}
          onNavigationStateChange={(s) => {
            setHost(hostOf(s.url));
            void finish(s.url);
          }}
          style={sty.flex}
        />
      )}
      {loading && <ActivityIndicator style={sty.spinner} color={t.colors.ink3} />}
    </View>
  );
}

const hostOf = (u: string) => {
  try {
    return new URL(u).hostname;
  } catch {
    return '';
  }
};

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    paddingHorizontal: t.space.l,
    paddingTop: t.space.m,
  },
  explain: { paddingHorizontal: t.space.l, paddingBottom: t.space.s },
  spinner: { position: 'absolute', top: 120, alignSelf: 'center' },
}));
