// Loaded only in demo mode (dev builds): see `flag.ts`.
import { Image } from 'react-native';
import { DEMO_ADS, DEMO_SUPPORTER } from './flag';
import { createDemoSite } from './site';

const uri = (asset: number) => Image.resolveAssetSource(asset)?.uri ?? '';

/** The SDK's fetch in demo mode. Images come from Metro, like any dev asset. */
export const demoFetch = createDemoSite(
  {
    sketch: uri(require('./sketch.jpg')),
    reactions: [
      require('./reactions/1.png'),
      require('./reactions/2.png'),
      require('./reactions/3.png'),
      require('./reactions/4.png'),
      require('./reactions/5.png'),
      require('./reactions/6.png'),
      require('./reactions/7.png'),
      require('./reactions/8.png'),
    ].map(uri),
    supporter: DEMO_SUPPORTER,
    ads: DEMO_ADS ? [require('./ads/banner.png'), require('./ads/tall1.png'), require('./ads/tall2.png')].map(uri) : [],
  },
  (method, path) => console.log(`[demo] no route for ${method} ${path}`),
).fetch;
