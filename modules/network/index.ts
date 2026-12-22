import { requireOptionalNativeModule } from 'expo';

type RawAttempt = {
  family: 'IPv4' | 'IPv6';
  address: string;
  tcp: boolean;
  tcpMs: number;
  tls: boolean;
  ms: number;
  error?: string;
};

/** modules/network. Optional: missing in Jest, web and dev clients built before 1.2.0. */
export const ScubaTalkNetwork = requireOptionalNativeModule<{
  setPreferIpv4(on: boolean): void;
  connectionTest(host: string): Promise<RawAttempt[]>;
  /** Android: routes web views through the proxy; resolves once it's in effect. */
  prepareWebView?(): Promise<void>;
}>('ScubaTalkNetwork');
