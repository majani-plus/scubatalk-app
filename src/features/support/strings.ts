import type { IconName } from '@/ui';

/**
 * Copy for supporting ScubaBoard. The money goes to ScubaBoard, never to ScubaTalk: keep saying so. The benefits are
 * ScubaBoard's own list (thread 598345). Ads only go once the member turns them off, and then most of them: don't
 * promise an ad-free forum.
 */
export const su = {
  title: 'Support ScubaBoard',
  note: 'Get a badge, fewer ads and more',
  removeAds: 'Remove ads',
  removeAdsNote: 'A benefit of supporting ScubaBoard',
  removeAdsText: 'Members who support ScubaBoard can turn off most ads, here and on its website.',
  cardText:
    'ScubaBoard runs on its members. Supporters help keep the lights on, get a badge and can turn off most ads. ScubaTalk gets none of the money.',
  see: 'See the benefits',
  no: 'No thanks',

  heroTitle: 'Help keep the lights on',
  heroText:
    'Every answer and trip report here came from a diver who shared it. Members who chip in keep ScubaBoard running for all of us.',
  perksTitle: 'What you get',
  perks: [
    { icon: 'star', title: 'A supporter badge', text: 'Next to your posts, with your name in red' },
    { icon: 'block', title: 'Fewer ads', text: 'Turn off most ads, here and on the website' },
    { icon: 'lock', title: 'The Supporting Member Forum', text: 'A forum only supporters can open' },
    { icon: 'edit', title: 'Your own title', text: 'Choose the words under your name' },
    { icon: 'messages', title: 'Unlimited direct messages', text: 'No cap on what you keep' },
    { icon: 'photo', title: 'Twice the gallery space', text: '512 MB for your photos instead of 256 MB' },
  ] satisfies { icon: IconName; title: string; text: string }[],
  choose: 'Choose your support',
  /** What a bigger membership adds, by ScubaBoard's upgrade id. */
  extra: {
    2: 'All of the above, with a Sponsor badge',
    3: 'For dive businesses: a Business badge, Hot Deals posts and the business forums',
  } as Record<number, string | undefined>,
  go: 'Continue to payment',
  goSite: 'See the options on ScubaBoard',
  small:
    'You pay ScubaBoard, on its own payment page, which shows whether it renews. ScubaTalk gets none of the money.',
  smallNoPrice: 'You pay ScubaBoard directly. ScubaTalk gets none of the money.',
  thanksTitle: 'You support ScubaBoard',
  thanksText: 'Thank you for helping keep the lights on.',
  close: 'Close',

  yours: 'Your supporter benefits',
  forum: 'Supporting Member Forum',
  hideAds: 'Turn off ads',
  adSettings: 'Ad settings',
  hideAdsNote: 'Hides most ads, here and online',
  hideAdsWait: 'After you save, ScubaBoard may take a while to stop sending ads.',
  customTitle: 'Title under your name',
} as const;

/** ScubaBoard's forum for supporting members. */
export const SUPPORTER_FORUM = 338;
