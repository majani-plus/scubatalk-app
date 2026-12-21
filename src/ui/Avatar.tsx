import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { avatarPairs, useTheme } from '@/theme';
import { Text } from './Text';

/** Same name, same colours, everywhere. */
export const avatarColors = (name: string) => {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return avatarPairs[h % avatarPairs.length];
};

type Props = { name: string; url?: string | null; size?: number; online?: boolean };

/** Member avatar: the site's image when there is one, else a coloured initial. Decorative: the name sits next to it. */
export function Avatar({ name, url, size, online }: Props) {
  const t = useTheme();
  const d = size ?? t.size.avatarMd;
  const [bg, fg] = avatarColors(name);
  return (
    <View style={{ width: d, height: d }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {url ? (
        <Image
          source={url}
          style={{ width: d, height: d, borderRadius: d / 2 }}
          recyclingKey={url}
          transition={120}
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.letter, { width: d, height: d, borderRadius: d / 2, backgroundColor: bg }]}>
          <Text
            style={{ color: fg, fontSize: d * 0.42, lineHeight: d * 0.5, fontWeight: '700' }}
            allowFontScaling={false}
          >
            {name.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      {online && (
        <View
          style={[
            styles.online,
            {
              width: d * 0.3,
              height: d * 0.3,
              borderRadius: d,
              backgroundColor: t.colors.success,
              borderColor: t.colors.surface,
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  letter: { alignItems: 'center', justifyContent: 'center' },
  online: { position: 'absolute', right: -1, bottom: -1, borderWidth: 2 },
});
