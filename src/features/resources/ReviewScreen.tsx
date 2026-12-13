import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { makeStyles, useTheme } from '@/theme';
import { Button, Icon, Text, TextField } from '@/ui';
import { useReviewResource } from './queries';
import { sr } from './strings';

const STARS = [1, 2, 3, 4, 5] as const;

/** Rate (1–5 stars) and review a resource. The site refuses reviews from members who haven't downloaded it. */
export function ReviewScreen() {
  const t = useTheme();
  const st = useStyles();
  const v = sr.review;
  const id = idParam(useLocalSearchParams<{ id: string }>().id);
  const [rating, setRating] = useState<(typeof STARS)[number]>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();
  const review = useReviewResource(id);

  const send = () => {
    if (!rating) return setError(v.needRating);
    if (!message.trim()) return setError(v.needMessage);
    setError(undefined);
    review.mutate(
      { rating, message: message.trim() },
      {
        onSuccess: () => {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.back();
        },
        onError: (e) => setError(`${v.failed} ${errorMessage(e)}`),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={st.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: t.space.xxl, gap: t.space.l }} keyboardShouldPersistTaps="handled">
        <Text variant="title2" accessibilityRole="header">
          {v.title}
        </Text>
        <Text variant="subhead" color="ink2">
          {v.help}
        </Text>
        <View style={st.stars} accessibilityRole="radiogroup">
          {STARS.map((n) => (
            <Pressable
              key={n}
              accessibilityRole="radio"
              accessibilityLabel={v.stars(n)}
              accessibilityState={{ checked: rating === n }}
              hitSlop={4}
              onPress={() => {
                void Haptics.selectionAsync();
                setRating(n);
              }}
              style={st.star}
            >
              <Icon
                name="star"
                size={32}
                filled={!!rating && n <= rating}
                color={rating && n <= rating ? 'action' : 'iconMuted'}
              />
            </Pressable>
          ))}
        </View>
        <TextField
          label={v.message}
          placeholder={v.placeholder}
          value={message}
          onChangeText={setMessage}
          multiline
          error={error}
        />
        <Button title={v.send} block loading={review.isPending} onPress={send} />
        <Button variant="plain" title={v.cancel} disabled={review.isPending} onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.surface },
  stars: { flexDirection: 'row', gap: t.space.s },
  star: { minWidth: t.size.touchMin, minHeight: t.size.touchMin, alignItems: 'center', justifyContent: 'center' },
}));
