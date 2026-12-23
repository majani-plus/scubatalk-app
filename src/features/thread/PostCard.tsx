import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Keyframe, ReduceMotion } from 'react-native-reanimated';
import { parseContent, type Post } from 'scubatalk-sdk';
import { toPlainText } from 'scubatalk-sdk';
import { PostAttachments, PostContent, PostErrorBoundary } from '@/features/content/PostContent';
import { unhidePost, useContentFilters } from '@/features/safety/filters';
import { ago } from '@/lib/format';
import { guardWrite, useSession } from '@/sdk/session';
import { st as s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Button, Icon, IconButton, staffBadge, supporterBadge, Text } from '@/ui';
import { db } from '@/sdk/client';
import { patchPost } from '@/sdk/hooks';
import { errorMessage } from '@/sdk/query';
import { ReactionIcon } from './ReactionIcon';
import { ReactionPicker, reactionChoices } from './ReactionPicker';
import { reactionSummary } from './reactions';
import { VoteBar } from './VoteBar';
import { noteEngagement } from '@/features/review/review';
import * as Haptics from 'expo-haptics';

type Props = {
  post: Post;
  isOp: boolean;
  onQuotePress?: (postId: number) => void;
  onReply?: (post: Post) => void;
  /** The thread takes no replies from you (locked, or account awaiting approval). */
  replyDisabled?: boolean;
  onMore?: (post: Post) => void;
  /** Tapped the reactions summary: show who reacted. */
  onReactionsPress?: (post: Post) => void;
  /** Show a short preview (the thread's first post above a gap); tapping it opens the full post. */
  collapsed?: boolean;
  /** Changes to briefly ring the post: the reader just jumped here (a quote tap). 0: none. */
  flash?: number;
};

/** One post: author, body, reactions summary, actions. Filtered posts collapse to a one-line notice. */
export const PostCard = memo(function PostCard({
  post,
  isOp,
  onQuotePress,
  onReply,
  replyDisabled,
  onMore,
  onReactionsPress,
  collapsed,
  flash,
}: Props) {
  const t = useTheme();
  const st = useStyles();
  const { loggedIn, user } = useSession();
  // Your own post: the site doesn't let you react to or vote on it.
  const own = !!user && post.author.id === user.id;
  const filters = useContentFilters();
  const blocks = useMemo(() => parseContent(post.html), [post.html]);
  const plain = useMemo(() => toPlainText(blocks), [blocks]);
  const [reveal, setReveal] = useState(false);
  const [open, setOpen] = useState(false);
  // Your reaction lives in the thread cache, so it survives the row remounting or the thread reopening.
  const mine = post.myReactionId;
  const [picker, setPicker] = useState(false);
  const [reactError, setReactError] = useState<string>();
  const react = async (id: number) => {
    setPicker(false);
    setReactError(undefined);
    patchPost(post.id, { myReactionId: mine === id ? undefined : id });
    try {
      const r = await db.posts.react(post.id, id);
      patchPost(post.id, { myReactionId: r.reactionId ?? undefined });
      if (r.reactionId) noteEngagement('reaction');
    } catch (e) {
      patchPost(post.id, { myReactionId: mine });
      setReactError(errorMessage(e));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };
  const myReaction = reactionChoices().find((r) => r.id === mine);
  const summary = reactionSummary(post);
  const short = collapsed && !open;

  const hidden = filters.isHidden(post.id);
  // Hiding a post you'd shown (a blocked member's, say) collapses it again.
  const [wasHidden, setWasHidden] = useState(hidden);
  if (hidden !== wasHidden) {
    setWasHidden(hidden);
    if (hidden) setReveal(false);
  }
  const reason = filters.isBlocked(post.author.id)
    ? s.thread.blocked
    : hidden
      ? s.thread.hidden
      : filters.matchesKeyword(plain)
        ? s.thread.filtered
        : null;
  if (reason && !reveal)
    return (
      <View style={[st.card, st.collapsed]}>
        <Text variant="footnote" color="ink2" style={st.flex}>
          {reason}
        </Text>
        <Button
          small
          variant="plain"
          title={s.thread.show}
          onPress={() => {
            // Your own hide is undone for good; a block, a filtered word or a hide for everyone still apply.
            if (filters.hiddenByYou(post.id)) unhidePost(post.id);
            setReveal(true);
          }}
        />
      </View>
    );

  const dives = post.author.extras['# of dives'] ?? post.author.extras.Dives;
  const subtitle = [post.author.title, dives && `${dives.replace(/\s*-\s*/, '–')} dives`].filter(Boolean).join(' · ');
  const supporter = supporterBadge(post.author.badges);
  const staff = staffBadge(post.author.badges);
  const needLogin = () => router.push('/login');

  return (
    <View style={[st.card, post.isSolution && { borderWidth: 2, borderColor: t.colors.success }]}>
      {/* The author line reads as one element; "More actions" sits beside it so screen readers reach it. */}
      <View style={st.head}>
        <View
          style={[st.head, st.flex]}
          accessible
          accessibilityLabel={[
            post.author.name,
            isOp && s.thread.op,
            staff,
            supporter,
            subtitle,
            post.bookmarked && s.thread.bookmarked,
            ago(post.date),
          ]
            .filter(Boolean)
            .join(', ')}
        >
          <Avatar
            name={post.author.name}
            url={post.author.avatarUrl}
            size={t.size.avatarLg}
            badges={post.author.badges}
          />
          <View style={st.flex}>
            <View style={st.nameRow}>
              {/* Wraps rather than cuts off at large text sizes (the subtitle below may truncate). */}
              <Text variant="headline" color={supporter ? 'actionText' : 'link'} numberOfLines={2} style={st.shrink}>
                {post.author.name}
              </Text>
              {!!staff && (
                <View style={[st.op, { backgroundColor: t.colors.navy }]}>
                  <Text variant="caption" color="onNavy">
                    {s.thread.staff}
                  </Text>
                </View>
              )}
              {isOp && (
                <View style={st.op}>
                  <Text variant="caption" color="onContainer">
                    {s.thread.op}
                  </Text>
                </View>
              )}
            </View>
            {!!subtitle && (
              <Text variant="footnote" color="ink2" numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>
          <View style={st.right}>
            <View style={st.nameRow}>
              {post.bookmarked && <Icon name="bookmark" size={14} color="actionText" filled />}
              {post.position !== undefined && (
                <Text variant="footnote" color="ink3" tabular>
                  #{post.position}
                </Text>
              )}
            </View>
            <Text variant="footnote" color={post.unread ? 'actionText' : 'ink3'} tabular>
              {ago(post.date)}
            </Text>
          </View>
        </View>
        {!short && (
          <IconButton
            icon="more"
            label={s.thread.more}
            tone="none"
            color="ink2"
            size={36}
            onPress={() => onMore?.(post)}
          />
        )}
      </View>
      {post.isSolution && (
        <View style={st.solution}>
          <Icon name="solution" size={14} color="onSuccessContainer" filled />
          <Text variant="footnote" weight="700" color="onSuccessContainer">
            {s.thread.solution}
          </Text>
        </View>
      )}
      {short ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={s.thread.showOriginalHint}
          onPress={() => setOpen(true)}
          style={st.preview}
        >
          <Text variant="body" color="ink2" numberOfLines={4}>
            {plain}
          </Text>
          <Text variant="subhead" weight="600" color="link">
            {s.thread.showOriginal}
          </Text>
        </Pressable>
      ) : (
        <PostErrorBoundary
          fallback={
            <Text variant="subhead" color="ink2">
              {s.thread.broken}
            </Text>
          }
        >
          <PostContent blocks={blocks} onQuotePress={onQuotePress} />
          <PostAttachments items={post.attachments ?? []} />
        </PostErrorBoundary>
      )}
      {!short && (
        <View style={st.foot}>
          {!!post.votes && <VoteBar post={post as Post & { votes: NonNullable<Post['votes']> }} own={own} />}
          {summary.total > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={post.reactionsText ?? s.thread.reactionCount(summary.total)}
              accessibilityHint={s.thread.whoReactedHint}
              onPress={() => onReactionsPress?.(post)}
              hitSlop={4}
              style={({ pressed }) => [st.reactions, pressed && { opacity: 0.6 }]}
            >
              <View style={st.stack}>
                {summary.ids.slice(0, 3).map((id, i) => (
                  <View key={id} style={[st.stackItem, i > 0 && st.stackOverlap]}>
                    <ReactionIcon id={id} size={20} />
                  </View>
                ))}
              </View>
              <Text variant="footnote" weight="600" color="ink2" tabular>
                {summary.total}
              </Text>
            </Pressable>
          )}
          <View style={st.actions}>
            <IconButton
              icon="react"
              filled={!!myReaction}
              label={myReaction ? `${s.thread.react}: ${myReaction.title}` : s.thread.react}
              accessibilityHint={own ? undefined : 'Opens the reactions'}
              tone="fill"
              size={40}
              color={myReaction ? 'actionText' : 'ink'}
              disabled={own}
              onPress={own ? undefined : loggedIn ? () => guardWrite() && setPicker(true) : needLogin}
            />
            <IconButton
              icon="reply"
              label={s.thread.reply}
              tone="fill"
              size={40}
              disabled={replyDisabled}
              onPress={loggedIn ? () => onReply?.(post) : needLogin}
            />
          </View>
        </View>
      )}
      {!!reactError && (
        <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
          {reactError}
        </Text>
      )}
      <ReactionPicker visible={picker} mine={mine} onPick={(id) => void react(id)} onClose={() => setPicker(false)} />
      {!!flash && (
        <Animated.View
          key={flash}
          entering={flashRing}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, st.flash]}
        >
          <View style={[StyleSheet.absoluteFill, st.flashTint]} />
        </Animated.View>
      )}
    </View>
  );
});

/** "You're here": a ring that fades in and out. Opacity only, so it stays under Reduce Motion. */
const flashRing = new Keyframe({
  0: { opacity: 0 },
  15: { opacity: 1 },
  60: { opacity: 1 },
  100: { opacity: 0 },
})
  .duration(1600)
  .reduceMotion(ReduceMotion.Never);

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.post,
    padding: t.space.l,
    gap: t.space.m,
    ...t.elevation.card,
  },
  collapsed: { flexDirection: 'row', alignItems: 'center', paddingVertical: t.space.s },
  flash: {
    borderRadius: t.radius.post,
    borderWidth: 2,
    borderColor: t.colors.link,
    overflow: 'hidden',
  },
  // A light wash under the ring; the post stays readable through it.
  flashTint: { backgroundColor: t.colors.container, opacity: 0.35 },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  op: { backgroundColor: t.colors.container, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 },
  right: { alignItems: 'flex-end', gap: 2 },
  solution: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    alignSelf: 'flex-start',
    backgroundColor: t.colors.successContainer,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  // Wraps when votes, reactions and actions don't fit (small phones, large text); actions stay right.
  foot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.space.s },
  actions: { flexDirection: 'row', gap: t.space.s, marginLeft: 'auto' },
  reactions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    minHeight: 40,
    paddingHorizontal: t.space.s,
    borderRadius: 999,
    backgroundColor: t.colors.fill,
  },
  stack: { flexDirection: 'row' },
  stackItem: { borderRadius: 999, borderWidth: 2, borderColor: t.colors.fill },
  stackOverlap: { marginLeft: -8 },
  preview: { gap: t.space.xs },
}));
