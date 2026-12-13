import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import Animated, { LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { makeStyles, useTheme } from '@/theme';
import { Button, Chip, ease, fadeIn, fadeOut, Icon, ms, popIn, Text } from '@/ui';
import { type CloseUnits, type PollDraft, type PollProblem, removeAnswer } from './poll';
import { cs } from './strings';

const UNITS: CloseUnits[] = ['hours', 'days', 'weeks', 'months'];

/** A labelled switch row (the whole row toggles). */
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const t = useTheme();
  const st = useStyles();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={st.toggle}
    >
      <View style={st.flex}>
        <Text variant="bodyUI">{label}</Text>
        {!!hint && (
          <Text variant="footnote" color="ink2">
            {hint}
          </Text>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: t.colors.harbour, false: t.colors.fillStrong }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

/**
 * The poll on a new thread: question, 2..`maxAnswers` answers, how many a voter may pick, the voting
 * options and when it closes. `problem` is shown under the part it's about once the member tries to post.
 */
export function PollFields({
  poll,
  onChange,
  onRemove,
  maxAnswers,
  problem,
}: {
  poll: PollDraft;
  onChange: (p: PollDraft) => void;
  onRemove: () => void;
  maxAnswers: number;
  problem?: PollProblem;
}) {
  const t = useTheme();
  const st = useStyles();
  const reduce = useReducedMotion();
  const set = (patch: Partial<PollDraft>) => onChange({ ...poll, ...patch });
  const input = [t.type.bodyUI, st.input];
  const error = (p: PollProblem[]) =>
    problem && p.includes(problem) ? (
      <Text variant="footnote" color="actionText" accessibilityLiveRegion="polite">
        {cs.pollProblem[problem]}
      </Text>
    ) : null;

  return (
    <Animated.View entering={fadeIn} exiting={fadeOut} style={st.card}>
      <View style={st.head}>
        <Icon name="list" size={18} color="ink2" />
        <Text variant="headline" accessibilityRole="header" style={st.flex}>
          {cs.poll}
        </Text>
        <Button small variant="plain" title={cs.removePoll} onPress={onRemove} />
      </View>

      <TextInput
        value={poll.question}
        onChangeText={(question) => set({ question })}
        placeholder={cs.pollQuestion}
        accessibilityLabel={cs.pollQuestion}
        placeholderTextColor={t.colors.ink3}
        maxLength={100}
        style={input}
      />
      {error(['question'])}

      <Text variant="footnote" weight="600" color="ink2">
        {cs.pollAnswers(maxAnswers)}
      </Text>
      {poll.answers.map((a, i) => (
        // Index keys: rows are plain text fields, and removing one should keep focus order simple.
        <Animated.View key={i} entering={popIn(reduce)} layout={reflow} style={st.answer}>
          <TextInput
            value={a}
            onChangeText={(v) => set({ answers: poll.answers.map((x, j) => (j === i ? v : x)) })}
            placeholder={cs.pollAnswer(i + 1)}
            accessibilityLabel={cs.pollAnswer(i + 1)}
            placeholderTextColor={t.colors.ink3}
            maxLength={100}
            style={[input, st.flex]}
          />
          {poll.answers.length > 2 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={cs.removeAnswer(i + 1)}
              hitSlop={8}
              onPress={() => set({ answers: removeAnswer(poll.answers, i) })}
              style={st.remove}
            >
              <Icon name="close" size={16} color="ink2" />
            </Pressable>
          )}
        </Animated.View>
      ))}
      {poll.answers.length < maxAnswers && (
        <View style={st.row}>
          <Button
            small
            variant="plain"
            icon="add"
            title={cs.addAnswer}
            onPress={() => set({ answers: [...poll.answers, ''] })}
          />
        </View>
      )}
      {error(['answers', 'tooManyAnswers', 'duplicateAnswers'])}

      <Text variant="footnote" weight="600" color="ink2">
        {cs.pollChoices}
      </Text>
      <View style={st.chips} accessibilityRole="radiogroup">
        {(['one', 'some', 'unlimited'] as const).map((l) => (
          <Chip
            key={l}
            label={cs.pollLimit[l]}
            selected={poll.limit === l}
            accessibilityRole="radio"
            accessibilityState={{ checked: poll.limit === l }}
            onPress={() => set({ limit: l })}
          />
        ))}
      </View>
      {poll.limit === 'some' && (
        <View style={st.row}>
          <Text variant="subhead" color="ink2">
            {cs.pollUpTo}
          </Text>
          <TextInput
            value={poll.maxVotes}
            onChangeText={(maxVotes) => set({ maxVotes: maxVotes.replace(/\D/g, '') })}
            accessibilityLabel={cs.pollMaxVotes}
            keyboardType="number-pad"
            maxLength={2}
            style={[input, st.number]}
          />
          <Text variant="subhead" color="ink2">
            {cs.pollChoicesUnit}
          </Text>
        </View>
      )}
      {error(['maxVotes'])}

      <View>
        <ToggleRow label={cs.pollChangeVote} value={poll.changeVote} onChange={(changeVote) => set({ changeVote })} />
        <ToggleRow
          label={cs.pollViewResults}
          value={poll.viewResultsUnvoted}
          onChange={(viewResultsUnvoted) => set({ viewResultsUnvoted })}
        />
        <ToggleRow
          label={cs.pollPublic}
          hint={cs.pollPublicHint}
          value={poll.publicVotes}
          onChange={(publicVotes) => set({ publicVotes })}
        />
        <ToggleRow label={cs.pollClose} value={poll.close} onChange={(close) => set({ close })} />
      </View>
      {poll.close && (
        <Animated.View entering={fadeIn} style={st.closeRow}>
          <Text variant="subhead" color="ink2">
            {cs.pollCloseAfter}
          </Text>
          <TextInput
            value={poll.closeLength}
            onChangeText={(closeLength) => set({ closeLength: closeLength.replace(/\D/g, '') })}
            accessibilityLabel={cs.pollCloseLength}
            keyboardType="number-pad"
            maxLength={3}
            style={[input, st.number]}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chips}>
            {UNITS.map((u) => (
              <Chip
                key={u}
                label={cs.pollUnits[u]}
                selected={poll.closeUnits === u}
                accessibilityRole="radio"
                accessibilityState={{ checked: poll.closeUnits === u }}
                onPress={() => set({ closeUnits: u })}
              />
            ))}
          </ScrollView>
        </Animated.View>
      )}
      {error(['closeLength'])}
    </Animated.View>
  );
}

const reflow = LinearTransition.duration(ms.enter).easing(ease.inOut);

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  card: { gap: t.space.s, padding: t.space.l, borderRadius: t.radius.tile, backgroundColor: t.colors.fill },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  input: {
    color: t.colors.ink,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.input,
    paddingHorizontal: t.space.m,
    minHeight: t.size.touchMin,
  },
  answer: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  remove: { width: t.size.touchMin, height: t.size.touchMin, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.space.s },
  number: { width: 64, textAlign: 'center' },
  closeRow: { gap: t.space.s },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.m,
    minHeight: t.size.touchMin,
    paddingVertical: t.space.xs,
  },
}));
