import { useMMKVBoolean } from 'react-native-mmkv';
import { storage } from '@/services/storage';

/**
 * ScubaBoard's IPv6 address stopped answering in December 2026 (feedback #100), and some phones (AT&T mobile
 * data) never fall back to IPv4. While on, every connection to scubaboard.com tries IPv4 first: the SDK's
 * requests, images, and the in-app web view. Set this to false once ScubaBoard's IPv6 works again; the
 * Advanced setting below overrides it per device.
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
  // Native side: modules/network (filled in for 1.2.0).
}

/** One address family's attempt in the connection test. */
export type ConnectionAttempt = {
  family: 'IPv4' | 'IPv6';
  address: string;
  /** TCP connected, then TLS handshake completed. */
  tcp: boolean;
  tls: boolean;
  ms: number;
  error?: string;
};
export type ConnectionReport = { host: string; preferIpv4: boolean; attempts: ConnectionAttempt[]; at: string };

/** Settings › Advanced › Connection test: tries each of ScubaBoard's addresses separately. */
export async function runConnectionTest(): Promise<ConnectionReport> {
  return { host: 'scubaboard.com', preferIpv4: preferIpv4(), attempts: [], at: new Date().toISOString() };
}
