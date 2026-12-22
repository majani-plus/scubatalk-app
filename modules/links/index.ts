import { requireOptionalNativeModule } from 'expo';

/** Android only (modules/links): whether ScubaTalk opens scubaboard.com links, and the system screen to change it. */
type LinksModule = {
  getState(): { supported: boolean; enabled?: boolean };
  openSettings(): void;
};

export default requireOptionalNativeModule<LinksModule>('Links');
