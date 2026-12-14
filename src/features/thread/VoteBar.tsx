import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { LayoutAnimationConfig, useReducedMotion } from 'react-native-reanimated';
import type { Post } from 'scubatalk-client';
import { db } from '@/sdk/client';
import { patchPost } from '@/sdk/hooks';
import { guardWrite, useSession } from '@/sdk/session';
import { makeStyles } from '@/theme';
import { IconButton, riseIn, Text } from '@/ui';

// Material's arrow_drop glyphs fill under half their box; SF Symbols' triangles fill most of theirs.
const ARROW = Platform.OS === 'android' ? 40 : 26;

/** Question threads: down, score (red when it's your vote), up, side by side in the post's footer (44pt targets). */
export function VoteBar({ post, own }: { post: Post & { votes: NonNullable<Post['votes']> }; own?: boolean }) {
  const sty = useStyles();
  const reduce = useReducedMotion();
  const { loggedIn } = useSession();
  // Kept in the thread cache (not row state), so a remounted row or reopened thread shows your vote.
  const state = { mine: post.votes.mine ?? null, score: post.votes.score };
  const set = (mine: 'up' | 'down' | null, score: number) =>
    patchPost(post.id, { votes: { ...post.votes, mine: mine ?? undefined, score } });
  const vote = async (dir: 'up' | 'down') => {
    if (!loggedIn) return router.push('/login');
    if (!guardWrite()) return;
    const undo = state.mine === dir;
    set(
      undo ? null : dir,
      state.score + (undo ? (dir === 'up' ? -1 : 1) : (dir === 'up' ? 1 : -1) * (state.mine ? 2 : 1)),
    );
    try {
      const r = await db.posts.vote(post.id, dir);
      set(r.vote, r.score);
      void Haptics.selectionAsync();
    } catch {
      set(state.mine, state.score);
    }
  };
  // Logged out: tapping goes to login. Your own post or no permission: greyed out.
  const can = !own && (post.votes.canVote || !loggedIn);
  // The new score rolls in from the side it moved toward: up from below, down from above.
  const [shown, setShown] = useState({ score: state.score, dir: 0 });
  if (shown.score !== state.score) setShown({ score: state.score, dir: Math.sign(state.score - shown.score) });
  return (
    <View style={sty.bar}>
      <IconButton
        icon="voteDown"
        filled={state.mine === 'down'}
        label={state.mine === 'down' ? 'Remove downvote' : 'Downvote'}
        tone="none"
        color={state.mine === 'down' ? 'actionText' : 'ink2'}
        iconSize={ARROW}
        disabled={!can}
        onPress={can ? () => void vote('down') : undefined}
      />
      {/* Skipped as the row mounts (scrolling back never replays it); a changed score remounts by key. */}
      <LayoutAnimationConfig skipEntering>
        <Animated.View key={state.score} entering={riseIn(6 * shown.dir, reduce, 180)} style={sty.score}>
          <Text
            variant="headline"
            color={state.mine ? 'actionText' : 'ink'}
            tabular
            accessibilityLabel={`Score ${state.score}`}
          >
            {state.score}
          </Text>
        </Animated.View>
      </LayoutAnimationConfig>
      <IconButton
        icon="voteUp"
        filled={state.mine === 'up'}
        label={state.mine === 'up' ? 'Remove upvote' : 'Upvote'}
        tone="none"
        color={state.mine === 'up' ? 'actionText' : 'ink2'}
        iconSize={ARROW}
        disabled={!can}
        onPress={can ? () => void vote('up') : undefined}
      />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: t.colors.fill, borderRadius: 999 },
  score: { minWidth: 20, alignItems: 'center' },
}));
