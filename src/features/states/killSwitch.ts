import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';

/**
 * Remote off switch: a static file on scubatalk.app the owner can edit if ScubaBoard asks us to
 * stop. Fails open: any error, timeout or odd content means "keep working".
 */
export const STATUS_URL = 'https://scubatalk.app/status.json';
/** `hiddenPosts` / `hiddenMembers`: content we hide for everyone after a report (we can't delete it on ScubaBoard). */
export type AppStatus = { disabled: boolean; message?: string; hiddenPosts?: number[]; hiddenMembers?: number[] };

const version = Constants.expoConfig?.version ?? '0';
const older = (a: string, b: string) => {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
};

export function parseStatus(raw: unknown, appVersion = version): AppStatus {
  if (!raw || typeof raw !== 'object') return { disabled: false };
  const r = raw as {
    disabled?: unknown;
    message?: unknown;
    minVersion?: unknown;
    hiddenPosts?: unknown;
    hiddenMembers?: unknown;
  };
  const ids = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x > 0).slice(0, 5000) : undefined;
  const tooOld = typeof r.minVersion === 'string' && older(appVersion, r.minVersion);
  const message = typeof r.message === 'string' ? r.message.slice(0, 500) : undefined;
  return {
    disabled: r.disabled === true || tooOld,
    message,
    hiddenPosts: ids(r.hiddenPosts),
    hiddenMembers: ids(r.hiddenMembers),
  };
}

async function fetchStatus(signal: AbortSignal): Promise<AppStatus> {
  try {
    // AbortSignal.any/timeout aren't reliable on React Native; chain by hand.
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 5000);
    signal.addEventListener('abort', () => ctl.abort());
    const res = await fetch(STATUS_URL, { signal: ctl.signal, headers: { accept: 'application/json' } }).finally(() =>
      clearTimeout(timer),
    );
    if (!res.ok) return { disabled: false };
    return parseStatus(await res.json());
  } catch {
    return { disabled: false };
  }
}

/** Checked at launch and when the app returns after an hour. */
export const useAppStatus = () =>
  useQuery({
    queryKey: ['app-status'],
    queryFn: ({ signal }) => fetchStatus(signal),
    staleTime: 60 * 60_000,
    retry: false,
  });
