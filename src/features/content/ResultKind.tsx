import { View } from 'react-native';
import { resolveLink, type SearchResult } from 'scubatalk-sdk';
import { sMessages } from '@/features/messages/strings';
import { makeStyles } from '@/theme';
import { Icon, Text } from '@/ui';

const isMessage = (r: SearchResult) => resolveLink(r.url).type === 'message';

/** What a search or activity result is. The site leaves direct messages unnamed. */
export const resultKind = (r: SearchResult) => (isMessage(r) ? sMessages.directMessage : r.kind);

/** The result's kind as a label; direct messages (only you and the people in them see those) stand out. */
export function ResultKind({ r }: { r: SearchResult }) {
  const st = useStyles();
  const kind = resultKind(r);
  if (!kind) return null;
  const dm = isMessage(r);
  return (
    <View style={[st.kind, dm && st.dm]}>
      {dm && <Icon name="messages" size={14} color="onNavy" />}
      <Text variant="footnote" weight="700" color={dm ? 'onNavy' : 'ink2'}>
        {kind}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.container,
  },
  dm: { backgroundColor: t.colors.navy },
}));
