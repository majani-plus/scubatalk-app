import { Image, type ImageContentFit } from 'expo-image';
import { Platform, Image as RNImage, type StyleProp, type ImageStyle } from 'react-native';

/** Images on the site itself: members-only attachments (resource descriptions, private forums) need the session. */
const isSite = (uri: string) => /^https:\/\/(www\.)?scubaboard\.com\//i.test(uri);

/**
 * An image that may need the ScubaBoard session. On Android, expo-image (Glide on its own OkHttp client) sends no
 * cookies, while React Native's Image (Fresco) forwards the shared CookieManager, the store the SDK logs in to.
 * So site images use RN's Image there; everything else, and iOS (both loaders use HTTPCookieStorage), uses expo-image.
 */
export function SiteImage({
  uri,
  style,
  contentFit = 'cover',
  onSize,
}: {
  uri: string;
  style?: StyleProp<ImageStyle>;
  contentFit?: Extract<ImageContentFit, 'cover' | 'contain'>;
  /** The image's own pixel size once loaded. */
  onSize?: (w: number, h: number) => void;
}) {
  if (Platform.OS === 'android' && isSite(uri))
    return (
      <RNImage
        source={{ uri }}
        style={style}
        resizeMode={contentFit}
        onLoad={onSize && ((e) => onSize(e.nativeEvent.source.width, e.nativeEvent.source.height))}
      />
    );
  return (
    <Image
      source={uri}
      style={style}
      contentFit={contentFit}
      transition={150}
      recyclingKey={uri}
      onLoad={onSize && ((e) => onSize(e.source.width, e.source.height))}
    />
  );
}
