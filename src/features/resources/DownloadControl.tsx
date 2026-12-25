import { useKeepAwake } from 'expo-keep-awake';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { isSite, openSitePage } from '@/lib/sitePage';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Button, Text } from '@/ui';
import { beforeReopening, type DownloadStart, formatSize, startSiteDownload } from './download';
import { sr } from './strings';

type State =
  | { step: 'idle'; error?: string }
  | { step: 'opening' }
  | { step: 'saving'; name: string; size?: number; received: number };

/**
 * Download, the way the stores expect in-app downloads to work: nothing big starts without the member
 * seeing the file's name and size; while it runs there's a progress bar, the size so far, a Cancel button
 * and a reminder to stay on the screen; leaving the screen or cancelling stops it and removes the partial
 * file. When it's done, the share sheet sends or saves it.
 *
 * The site counts a download as soon as the link opens, before the app can know the name or size.
 */
export function DownloadControl({ id }: { id: number }) {
  const t = useTheme();
  const st = useStyles();
  const [state, setState] = useState<State>({ step: 'idle' });
  const current = useRef<Extract<DownloadStart, { kind: 'file' }> | null>(null);
  const alive = useRef(true);

  // Leaving the screen stops the download (the partial file goes with it).
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      current.current?.cancel();
    };
  }, []);

  const set = (s: State) => alive.current && setState(s);

  const save = async (d: Extract<DownloadStart, { kind: 'file' }>) => {
    set({ step: 'saving', name: d.name, size: d.size, received: 0 });
    let last = 0;
    try {
      const file = await d.save((received) => {
        // About ten updates a second is plenty for a progress bar.
        const now = Date.now();
        if (now - last < 100) return;
        last = now;
        set({ step: 'saving', name: d.name, size: d.size, received });
      });
      // Cancelled (or the screen closed) after the last bytes arrived: drop the file, no share sheet.
      const cancelled = current.current !== d || !alive.current;
      current.current = null;
      set({ step: 'idle' });
      if (cancelled) {
        if (file.exists) file.delete();
        return;
      }
      // Loaded on use: dev clients built before 1.2.0 don't have the native module.
      const Sharing = await import('expo-sharing');
      await Sharing.shareAsync(file.uri, { mimeType: d.type, dialogTitle: d.name });
    } catch (e) {
      const cancelled = current.current !== d || (e as Error)?.name === 'AbortError';
      current.current = null;
      set(cancelled ? { step: 'idle' } : { step: 'idle', error: `${sr.dl.failed} ${errorMessage(e)}` });
    }
  };

  const start = async () => {
    set({ step: 'opening' });
    try {
      const r = await db.resources.download(id);
      if (r.external || !isSite(r.url)) {
        set({ step: 'idle' });
        await WebBrowser.openBrowserAsync(r.url);
        return;
      }
      await beforeReopening();
      if (!alive.current) return;
      const d = await startSiteDownload(r.url);
      if (d.kind === 'page') {
        await beforeReopening();
        if (!alive.current) return;
        set({ step: 'idle' });
        openSitePage(r.url);
        return;
      }
      current.current = d;
      set({ step: 'idle' });
      Alert.alert(
        sr.dl.confirmTitle(d.name),
        sr.dl.confirmText(d.size === undefined ? undefined : formatSize(d.size)),
        [
          {
            text: sr.dl.cancel,
            style: 'cancel',
            onPress: () => {
              current.current = null;
              d.cancel();
            },
          },
          { text: sr.dl.download, isPreferred: true, onPress: () => void save(d) },
        ],
        { cancelable: true, onDismiss: cancel },
      );
    } catch (e) {
      set({ step: 'idle', error: errorMessage(e) });
    }
  };

  const cancel = () => {
    const d = current.current;
    current.current = null;
    d?.cancel();
    set({ step: 'idle' });
  };

  if (state.step === 'saving') {
    const { name, received } = state;
    // A compressed reply can run past its Content-Length: then the size is unknown.
    const size = state.size && received <= state.size ? state.size : undefined;
    const pct = size ? Math.min(100, Math.round((received / size) * 100)) : undefined;
    const sofar = size ? sr.dl.progress(formatSize(received), formatSize(size)) : sr.dl.received(formatSize(received));
    return (
      <View style={st.box}>
        <KeepAwake />
        <View style={st.row}>
          <Text variant="bodyUI" numberOfLines={1} style={st.flex}>
            {sr.dl.saving(name)}
          </Text>
          {pct === undefined && <ActivityIndicator size="small" color={t.colors.harbour} />}
        </View>
        {pct !== undefined && (
          <View
            style={st.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={sr.dl.saving(name)}
            accessibilityValue={{ min: 0, max: 100, now: pct }}
          >
            <View style={[st.fill, { width: `${pct}%` }]} />
          </View>
        )}
        <View style={st.row}>
          <View style={st.flex}>
            <Text variant="footnote" color="ink2">
              {sofar}
            </Text>
            <Text variant="footnote" color="ink3">
              {sr.dl.stay}
            </Text>
          </View>
          <Button title={sr.dl.cancel} variant="tonal" small onPress={cancel} />
        </View>
      </View>
    );
  }

  return (
    <>
      <Button title={sr.download} icon="down" block loading={state.step === 'opening'} onPress={() => void start()} />
      {!!(state.step === 'idle' && state.error) && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {state.error}
        </Text>
      )}
    </>
  );
}

/** Auto-lock would suspend the app and stall the download. */
function KeepAwake() {
  useKeepAwake('download');
  return null;
}

const useStyles = makeStyles((t) => ({
  box: {
    gap: t.space.s,
    padding: t.space.m,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: t.colors.fill,
  },
  fill: { height: '100%', borderRadius: 4, backgroundColor: t.colors.harbour },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  flex: { flex: 1 },
}));
