import { useEffect, useState } from 'react';
import { useMMKVBoolean } from 'react-native-mmkv';
import { ScubaTalkNetwork } from '../../modules/network';
import { storage } from '@/services/storage';

/**
 * ScubaBoard's IPv6 address stopped answering in December 2026 (feedback #100; still refusing connections from 11 of
 * 11 places in the US and Europe on 23 December, feedback #120), and some phones (AT&T mobile
 * data) never fall back to IPv4. While on, every connection to scubaboard.com tries IPv4 first: the SDK's
 * requests, images, and the in-app web view. Set this to false once ScubaBoard's IPv6 works again; the
 * Advanced setting below overrides it per device.
 *
 * Native side: modules/network. Android: OkHttp tries IPv4 first, and the web view goes through a local
 * proxy that does. iOS 17+: everything to scubaboard.com goes through that proxy. Off: the system's order.
 * To drop the workaround for good, set this to false, then later delete modules/network and this file's
 * native calls (docs/internal/research/stack.md, "IPv4 first").
 */
export const PREFER_IPV4_DEFAULT = true;
export const PREFER_IPV4 = 'network.preferIpv4';

export const preferIpv4 = () => storage.getBoolean(PREFER_IPV4) ?? PREFER_IPV4_DEFAULT;

/** Settings › Advanced. Takes effect on the next connection, no restart. */
export function usePreferIpv4(): [boolean, (on: boolean) => void] {
  const [stored] = useMMKVBoolean(PREFER_IPV4, storage);
  return [
    stored ?? PREFER_IPV4_DEFAULT,
    (on) => {
      storage.set(PREFER_IPV4, on);
      applyNetworkPrefs();
    },
  ];
}

/** Hands the stored preference to the native network layer. Called at app start and on every change. */
export function applyNetworkPrefs() {
  ScubaTalkNetwork?.setPreferIpv4(preferIpv4());
}

/** One address family's attempt in the connection test. */
export type ConnectionAttempt = {
  family: 'IPv4' | 'IPv6';
  address: string;
  /** TCP connected, then TLS handshake completed (on a separate connection, with SNI scubaboard.com). */
  tcp: boolean;
  tls: boolean;
  /** Time to the TCP connection. */
  tcpMs?: number;
  /** The attempt's total time: to the end of the TLS handshake, or to the failure. */
  ms: number;
  error?: string;
};
export type ConnectionReport = { host: string; preferIpv4: boolean; attempts: ConnectionAttempt[]; at: string };

/** Settings › Advanced › Connection test: tries each of ScubaBoard's addresses separately. */
export async function runConnectionTest(): Promise<ConnectionReport> {
  const host = 'scubaboard.com';
  const attempts = (await ScubaTalkNetwork?.connectionTest(host)) ?? [];
  return { host, preferIpv4: preferIpv4(), attempts, at: new Date().toISOString() };
}

const step = (ok: boolean, ms?: number) => `${ok ? 'ok' : 'failed'}${ms === undefined ? '' : ` ${ms} ms`}`;

/** The report as plain text, for "Copy result". */
export function formatConnectionReport(r: ConnectionReport, about = ''): string {
  return [
    `ScubaTalk connection test, ${r.at}${about ? ` (${about})` : ''}`,
    `${r.host}, Prefer IPv4 ${r.preferIpv4 ? 'on' : 'off'}`,
    ...(r.attempts.length ? r.attempts : [undefined]).map((a) =>
      a
        ? `${a.family} ${a.address}: TCP ${step(a.tcp, a.tcp ? a.tcpMs : a.ms)}` +
          (a.tcp ? `, TLS ${step(a.tls, a.ms)}` : '') +
          (a.error ? ` (${a.error})` : '')
        : 'No addresses found',
    ),
  ].join('\n');
}

let webViewReady: Promise<void> | undefined;

/**
 * True once web views go through the IPv4-first proxy (Android sets it up the first time a web view opens,
 * so launch doesn't pay for loading the WebView provider). Render the WebView only after this.
 */
export function useWebViewReady() {
  const prepare = ScubaTalkNetwork?.prepareWebView;
  const [ready, setReady] = useState(!prepare);
  useEffect(() => {
    if (ready || !prepare) return;
    webViewReady ??= prepare().catch(() => {});
    void webViewReady.then(() => setReady(true));
  }, [ready, prepare]);
  return ready;
}
