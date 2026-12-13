/* eslint-disable -- throwaway dev spike; handlers are built at render on purpose */
// Dev-only spike: proves the SDK on a real React Native runtime. Driven by .maestro/spike.yaml.
// Read-only against the live site; the upload check posts to a local echo server, never ScubaBoard.
import { File, Paths } from 'expo-file-system';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { parseForumList, parseThread, ScubaTalk } from 'scubatalk-client';
import { WebView } from 'react-native-webview';
import SiteCookies from '../../modules/site-cookies';

const UA = `ScubaTalk/1.0.0 (${Platform.OS}; +https://scubatalk.app)`;
const BASE = 'https://scubaboard.com/community';
const ECHO = Platform.OS === 'android' ? 'http://10.0.2.2:8765' : 'http://localhost:8765';

const client = () => new ScubaTalk({ cookieMode: 'platform', userAgent: UA, minIntervalMs: 1000 });

// Never reachable outside dev builds: deep links could otherwise trigger its actions (e.g. sign-out).
export default function SpikeRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Spike />;
}

function Spike() {
  const [log, setLog] = useState<string[]>([]);
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [web, setWeb] = useState(false);
  const db = useRef(client());
  const { run } = useLocalSearchParams<{ run?: string }>();
  const out = (line: string) => {
    console.log(`SPIKE ${line}`);
    setLog((l) => [...l, line]);
  };
  const step = (name: string, fn: () => Promise<string>) => async () => {
    try {
      out(`${name}: PASS ${await fn()}`);
    } catch (e) {
      out(`${name}: FAIL ${(e as Error).message}`);
    }
  };

  const guest = step('guest', async () => {
    const r = await db.current.page('/forums/');
    const t0 = performance.now();
    const cats = parseForumList(r.text);
    const ms = Math.round(performance.now() - t0);
    if (!cats.length) throw new Error('no categories');
    return `cats=${cats.length} bytes=${r.text.length} parseMs=${ms}`;
  });
  const thread = step('thread', async () => {
    const r = await db.current.page('/threads/672070/');
    const t0 = performance.now();
    const t = parseThread(r.text);
    return `posts=${t.items.length} bytes=${r.text.length} parseMs=${Math.round(performance.now() - t0)}`;
  });
  const redirect = step('redirect', async () => {
    const r = await fetch(`${BASE}/threads/672070/latest`, { redirect: 'manual', headers: { 'user-agent': UA } });
    if (r.status < 300 || r.status >= 400) throw new Error(`status ${r.status}`);
    return `status=${r.status} location=${r.headers.get('location') ? 'yes' : 'no'}`;
  });
  const doLogin = step('login', async () => {
    // Automated runs read credentials from a file dropped into the sandbox, then delete it.
    const creds = new File(Paths.document, 'spike-creds.json');
    const c = creds.exists ? JSON.parse(creds.textSync()) : { login, password };
    if (creds.exists) creds.delete();
    const res = await db.current.auth.login(c.login, c.password);
    setPassword('');
    if (res.status !== 'ok') return `status=${res.status}`;
    return `loggedIn=${db.current.loggedIn} user=${db.current.user ? 'yes' : 'no'}`;
  });
  const session = step('session', async () => {
    db.current = client();
    await db.current.page('/forums/');
    return `loggedIn=${db.current.loggedIn}`;
  });
  const names = step('cookies', async () => {
    const n = await SiteCookies.names(`${BASE}/`);
    return `names=${n.join('|')}`;
  });
  const clear = step('clear', async () => {
    await SiteCookies.clear(['scubaboard.com']);
    const n = await SiteCookies.names(`${BASE}/`);
    db.current = client();
    await db.current.page('/forums/');
    return `left=${n.filter((x) => x.startsWith('xf_')).length} loggedIn=${db.current.loggedIn}`;
  });
  const upload = step('upload', async () => {
    const f = new File(Paths.cache, 'spike-photo.jpg');
    if (f.exists) f.delete();
    f.create();
    f.write(new Uint8Array(2048).fill(7));
    const body = new FormData();
    body.append('_xfToken', 'x');
    body.append('upload', f as unknown as Blob, f.name);
    const r = await fetch(`${ECHO}/echo`, { method: 'POST', body });
    return `status=${r.status} ${await r.text()}`;
  });

  useEffect(() => {
    const plans: Record<string, (() => Promise<void>)[]> = {
      '1': [guest, thread, redirect, upload, doLogin, names, async () => setWeb(true)],
      '3': [doLogin, names],
      '4': [names, session, clear, names],
      '2': [session, names, clear],
    };
    if (!run || !plans[run]) return;
    (async () => {
      for (const f of plans[run]) await f();
      out('done');
    })();
  }, [run]);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 64, gap: 8 }}>
      <TextInput
        testID="login"
        placeholder="login"
        value={login}
        onChangeText={setLogin}
        autoCapitalize="none"
        style={{ borderWidth: 1, padding: 8 }}
      />
      <TextInput
        testID="password"
        placeholder="password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={{ borderWidth: 1, padding: 8 }}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
        <Button testID="btn-guest" title="guest" onPress={guest} />
        <Button testID="btn-thread" title="thread" onPress={thread} />
        <Button testID="btn-redirect" title="redirect" onPress={redirect} />
        <Button testID="btn-login" title="login" onPress={doLogin} />
        <Button testID="btn-session" title="session" onPress={session} />
        <Button testID="btn-cookies" title="cookies" onPress={names} />
        <Button testID="btn-clear" title="clear" onPress={clear} />
        <Button testID="btn-upload" title="upload" onPress={upload} />
        <Button testID="btn-web" title="web" onPress={() => setWeb(true)} />
      </View>
      {web && (
        <View style={{ height: 120 }}>
          <WebView
            source={{ uri: `${BASE}/account/` }}
            userAgent={UA}
            sharedCookiesEnabled
            injectedJavaScript="window.ReactNativeWebView.postMessage(document.documentElement.getAttribute('data-logged-in') || 'none'); true;"
            onMessage={(e) => out(`web: PASS loggedIn=${e.nativeEvent.data}`)}
          />
        </View>
      )}
      <Text testID="log" selectable>
        {log.join('\n')}
      </Text>
    </ScrollView>
  );
}
