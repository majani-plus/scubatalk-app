import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { db } from '@/sdk/client';
import { mergeReactions, type ReactionChoice } from './reactions';

export const reactionChoices = () => mergeReactions(db.reactionTypes, db.baseUrl);
export const reactionById = (id: number): ReactionChoice | undefined => reactionChoices().find((r) => r.id === id);

/**
 * A reaction's own art from the site (the same icons as on ScubaBoard), at `size` points. Falls back to
 * the reaction's token colour if the image can't load. Decorative: label the control around it.
 */
export function ReactionIcon({ id, size }: { id: number; size: number }) {
  const r = reactionById(id);
  const [failed, setFailed] = useState(false);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (!r || failed) return <View style={[round, { backgroundColor: r?.color ?? 'transparent' }]} />;
  return (
    <Image
      source={r.imageUrl}
      style={round}
      contentFit="contain"
      cachePolicy="memory-disk"
      onError={() => setFailed(true)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
