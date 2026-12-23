import { requireOptionalNativeModule } from 'expo';

/**
 * Web Push (RFC 8291) device keys. The private key and auth secret never reach JavaScript: iOS keeps
 * them in the Keychain (App Group access group, readable by the Notification Service Extension),
 * Android in SharedPreferences wrapped by an Android Keystore key. Optional, so a build without the
 * module (Jest, an old dev client) reports push as unavailable instead of crashing on import.
 */
type WebPushModule = {
  /** New P-256 key pair and 16-byte auth secret (replacing old ones). Both base64url; p256dh is the uncompressed point. */
  generateKeys(): Promise<{ p256dh: string; auth: string }>;
  deleteKeys(): Promise<void>;
  /** Standard-base64 aes128gcm body (the relay's `wp`) → plaintext JSON. Rejects on a bad key or tampered body. */
  decrypt(base64Body: string): Promise<string>;
  /** Android only from here on (iOS has expo-notifications for these). The page of the notification that started the app, once. */
  takeTap?(): string | null;
  /** Its new messages show no notification while it's on screen. */
  setOpenConversation?(title: string | null): void;
  addListener?(event: 'onPush', listener: () => void): { remove(): void };
  addListener?(event: 'onTap', listener: (e: { url: string }) => void): { remove(): void };
};

export default requireOptionalNativeModule<WebPushModule>('WebPush');
