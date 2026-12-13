import { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSession } from '@/sdk/session';
import { Banner } from '@/ui';

/** The site's own notice when the account can't post yet (awaiting approval or email confirmation, banned). */
export function AccountStatusBanner() {
  const { loggedIn, account } = useSession();
  const show = loggedIn && account.state !== 'valid';
  const text =
    account.notices[0] ??
    (account.state === 'awaiting-approval'
      ? 'Your account is awaiting approval by a ScubaBoard administrator. You can read, but not post yet.'
      : account.state === 'awaiting-email'
        ? 'Confirm your email address to finish setting up your ScubaBoard account.'
        : 'Your ScubaBoard account is restricted.');
  // Already known when the screen opens: just there. Appears once the session settles: settles in.
  return (
    <LayoutAnimationConfig skipEntering>
      {show && <Banner tone="warning" icon="time" text={text} />}
    </LayoutAnimationConfig>
  );
}
