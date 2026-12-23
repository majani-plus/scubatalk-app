import { View } from 'react-native';
import { makeStyles } from '@/theme';
import { Button, SupporterStar, Text } from '@/ui';
import { su } from './strings';
import { declineSupport, openSupport } from './support';

/** At the end of a long thread, rarely (see `supportCardDue`): what supporting ScubaBoard does, and a way out for good. */
export function SupportCard({ onClose }: { onClose: () => void }) {
  const st = useStyles();
  return (
    <View style={st.card}>
      <View style={st.head}>
        <SupporterStar size={26} />
        <Text variant="headline" accessibilityRole="header" style={st.flex}>
          {su.title}
        </Text>
      </View>
      <Text variant="subhead" color="ink2">
        {su.cardText}
      </Text>
      <View style={st.buttons}>
        <Button small variant="tonal" title={su.see} onPress={openSupport} />
        <Button
          small
          variant="plain"
          title={su.no}
          onPress={() => {
            declineSupport();
            onClose();
          }}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.space.l,
    gap: t.space.m,
    ...t.elevation.card,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
}));
