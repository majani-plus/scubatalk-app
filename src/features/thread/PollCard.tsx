import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import type { Poll, PollResult } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { errorMessage } from '@/sdk/query';
import { guardWrite, useSession } from '@/sdk/session';
import { makeStyles, useTheme } from '@/theme';
import { Button, Card, Icon, Text } from '@/ui';

/** Thread poll: vote form when allowed, else results with bars. */
export function PollCard({ threadId, poll }: { threadId: number; poll: Poll }) {
  const t = useTheme();
  const sty = useStyles();
  const { loggedIn } = useSession();
  const [picked, setPicked] = useState<number[]>([]);
  const [voted, setVoted] = useState<PollResult[]>();
  const [showResults, setShowResults] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const fetched = useQuery({
    queryKey: ['poll', threadId],
    queryFn: ({ signal }) => db.threads.pollResults(threadId, { signal }),
    enabled: showResults && !poll.results,
  });
  const results = voted ?? poll.results ?? fetched.data;
  const voting = loggedIn && poll.canVote && !voted && !showResults;

  const toggle = (id: number) =>
    setPicked((p) => (poll.multiple ? (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]) : [id]));
  const vote = async () => {
    if (!guardWrite()) return;
    setBusy(true);
    setError(undefined);
    try {
      setVoted(await db.threads.vote(threadId, picked));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={sty.card}>
      <Text variant="headline" accessibilityRole="header">
        {poll.question}
      </Text>
      {voting
        ? poll.responses.map((r) => {
            const on = picked.includes(r.id);
            return (
              <Pressable
                key={r.id}
                accessibilityRole={poll.multiple ? 'checkbox' : 'radio'}
                accessibilityState={{ checked: on }}
                onPress={() => toggle(r.id)}
                style={[sty.option, on && { borderColor: t.colors.harbour, backgroundColor: t.colors.container }]}
              >
                <Icon
                  name={on ? 'check' : poll.multiple ? 'add' : 'chevron'}
                  size={16}
                  color={on ? 'navy' : 'iconMuted'}
                />
                <Text variant="bodyUI" style={sty.flex}>
                  {r.text}
                </Text>
              </Pressable>
            );
          })
        : (results ?? []).map((r) => (
            <View
              key={r.text}
              style={sty.result}
              accessible
              accessibilityLabel={`${r.text}, ${r.percentage}%, ${r.votes} votes${r.voted ? ', your vote' : ''}`}
            >
              <View
                style={[
                  sty.bar,
                  {
                    width: `${Math.max(2, r.percentage)}%`,
                    backgroundColor: r.voted ? t.colors.actionTint : t.colors.fillStrong,
                  },
                ]}
              />
              <Text variant="subhead" weight={r.voted ? '700' : '500'} style={sty.flex}>
                {r.text}
              </Text>
              <Text variant="subhead" color="ink2" tabular>
                {r.percentage}%
              </Text>
            </View>
          ))}
      {!!(error || fetched.isError) && (
        <Text variant="footnote" color="actionText">
          {error ?? errorMessage(fetched.error)}
        </Text>
      )}
      {voting ? (
        <View style={sty.row}>
          <Button small title="Vote" disabled={!picked.length} loading={busy} onPress={vote} />
          <Button small variant="plain" title="View results" onPress={() => setShowResults(true)} />
        </View>
      ) : (
        !results && (
          <Button
            small
            variant="plain"
            title="View results"
            loading={fetched.isFetching}
            // After a failed load the query is already enabled: retry it.
            onPress={() => (showResults ? void fetched.refetch() : setShowResults(true))}
          />
        )
      )}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  card: { gap: t.space.s },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: t.space.s },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: t.size.touchMin,
    paddingHorizontal: t.space.m,
    borderRadius: t.radius.input,
    borderWidth: 1.5,
    borderColor: t.colors.line,
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: 40,
    paddingHorizontal: t.space.m,
    borderRadius: 12,
    overflow: 'hidden',
  },
  bar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
}));
