import { useNetworkState } from 'expo-network';
import { queryClient } from '@/sdk/query';
import { Banner } from '@/ui';
import { sx } from './strings';

/** Navy "You're offline" notice with Retry; renders nothing while online or still unknown. */
export function OfflineBanner() {
  const net = useNetworkState();
  // Both fields start undefined; only a definite false counts, so cold starts don't flash the banner.
  if (net.isConnected !== false && net.isInternetReachable !== false) return null;
  return (
    <Banner
      icon="offline"
      text={sx.offline}
      action={sx.retry}
      onAction={() => void queryClient.refetchQueries({ type: 'active', stale: true })}
    />
  );
}
