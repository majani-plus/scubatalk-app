/** Copy for ScubaBoard's ads. */
export const sa = {
  chip: 'Ad',
  from: 'From ScubaBoard',
  why: 'Why ads?',
  hide: 'Hide this ad',
  label: (host?: string) => (host ? `Advertisement, opens ${host}` : 'Advertisement from ScubaBoard'),
  whyTitle: 'Why you see ads',
  whyText: [
    "These are ScubaBoard's own ads, the same ones you'd see on its website. The businesses behind them help keep the forum running.",
    'ScubaTalk and Majani Plus earn nothing from them.',
    "ScubaBoard picks which ads to show, and counts how often each is seen and tapped, as on its website. Tapping one opens the advertiser's website in your browser.",
  ],
  close: 'OK',
} as const;
