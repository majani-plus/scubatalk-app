import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { openResult } from '@/features/content/links';
import { useContentFilters } from '@/features/safety/filters';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isScubaTalkError, type SearchResult } from 'scubatalk-sdk';
import { ago, idParam } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { s } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  Avatar,
  Button,
  Chip,
  EmptyState,
  Icon,
  PostCount,
  ScreenHeader,
  Skeleton,
  TabTitle,
  Text,
  TextField,
  type TextVariant,
  useTabScrollToTop,
} from '@/ui';
import { ROW_PRESS_DELAY } from '@/ui/motion';
import { splitHighlights } from './highlight';
import { clearFilter, filterChips, NO_FILTERS, type SearchFilters } from './filters';
import { FiltersSheet } from './FiltersSheet';
import { type SearchOptions, searchQueryOptions, useMemberSearch, useSearch } from './queries';
import { ss } from './strings';

type Scope = keyof typeof ss.scopes;

/** The site's own sentence for bad input ("The following members could not be found: x."), else the usual message. */
const siteMessage = (e: unknown) =>
  (isScubaTalkError(e, ['NOT_FOUND', 'VALIDATION']) && e.details[0]) || errorMessage(e);
const SCOPES = Object.keys(ss.scopes) as Scope[];

// Threads and posts are one content type on the site ("post"), so Threads/Posts filter the loaded pages.
const inScope = (r: SearchResult, scope: Scope) =>
  scope === 'threads' ? r.kind.startsWith('Thread') : scope === 'posts' ? r.kind.startsWith('Post') : true;

/**
 * The Search tab; `scoped` is the pushed copy opened from a forum or thread ("Search this forum"): no title, a
 * compact focused field, one "In: …" chip, and the other filters behind a Filters chip.
 */
export function SearchScreen({ scoped }: { scoped?: boolean }) {
  const t = useTheme();
  const st = useStyles();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const listRef = useTabScrollToTop<FlashListRef<SearchResult>>();
  const [submitted, setSubmitted] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [filters, setFilters] = useState<SearchFilters>(NO_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const order = filters.order;
  const [titleOnly, setTitleOnly] = useState(false);
  // "Posted by": typed in its own field, applied when a search is submitted.
  const [byOpen, setByOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [byText, setByText] = useState('');
  const [member, setMember] = useState('');
  // Opened from a forum or thread ("Search this forum"): results stay inside it until the chip is removed.
  const params = useLocalSearchParams<{ forum?: string; thread?: string; within?: string }>();
  const [within, setWithin] = useState(() =>
    params.forum || params.thread
      ? { forumId: idParam(params.forum), threadId: idParam(params.thread), title: params.within ?? '' }
      : undefined,
  );
  const threadScope = !!within?.threadId;
  const opts: SearchOptions = {
    order,
    titleOnly,
    member,
    forumId: within?.forumId || filters.forum?.id || undefined,
    childForums: within?.forumId ? undefined : filters.childForums,
    threadId: within?.threadId || undefined,
    newerThan: filters.newerThan,
    ...(!threadScope && {
      prefixIds: filters.prefixes.map((p) => p.id),
      minReplies: filters.minReplies,
      type: filters.type?.value,
    }),
  };
  const chips = filterChips(filters);
  // Search on submit only: the SDK paces requests and the site rate-limits searches.
  const qc = useQueryClient();
  const q = useSearch(scope === 'members' ? '' : submitted, scope === 'members' ? { order } : opts);
  const k = text.trim();
  const m = scope !== 'members' && byOpen ? byText.trim() : '';
  // Keywords, or just a member ("Posted by"): the site searches either.
  const canSearch = !!k || !!m;
  /** `again`: the same search runs afresh from page 1 (results never go stale on their own). */
  const run = (again: boolean) => {
    if (!canSearch) return;
    if (again && k === submitted && m === member)
      void qc.resetQueries({ queryKey: ['search', k, searchQueryOptions(opts)] });
    setSubmitted(k);
    setMember(m);
  };
  const submit = () => run(true);
  const searched = !!submitted || !!member;
  const all = q.data?.pages.flatMap((p) => p.items) ?? [];
  const content = useContentFilters();
  const items = all.filter((r) => inScope(r, scope) && !content.hides(r.author?.id, `${r.title} ${r.snippet}`));
  const loaded = !!q.data && scope !== 'members';
  // Scoped: no member search, and inside one thread "threads or posts" means nothing.
  const scopes = scoped ? (within?.threadId ? [] : SCOPES.filter((k) => k !== 'members')) : SCOPES;
  const active = (scope !== 'all' ? 1 : 0) + (titleOnly ? 1 : 0) + (byOpen ? 1 : 0) + chips.length;
  const showFilters = !scoped || filtersOpen;
  const field = scoped ? (
    <View style={st.searchBar}>
      <Icon name="search" size={18} color="ink3" />
      <TextInput
        autoFocus
        accessibilityLabel={within ? ss.within(within.title) : ss.field}
        placeholder={ss.placeholder}
        placeholderTextColor={t.colors.ink3}
        selectionColor={t.colors.harbour}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        returnKeyType="search"
        clearButtonMode="while-editing"
        autoCapitalize="none"
        autoCorrect={false}
        style={[t.type.bodyUI, st.searchInput]}
      />
    </View>
  ) : (
    <TextField
      label={ss.field}
      placeholder={ss.placeholder}
      value={text}
      onChangeText={setText}
      onSubmitEditing={submit}
      returnKeyType="search"
      clearButtonMode="while-editing"
      autoCapitalize="none"
      autoCorrect={false}
    />
  );

  const list = (
    <FlashList
      ref={listRef}
      // Header content (banners, chips, states) changes height after rows load: keep the top in view.
      maintainVisibleContentPosition={{ disabled: true }}
      data={scope === 'members' ? [] : items}
      style={{ backgroundColor: t.colors.bg }}
      // iOS native tabs inset scroll views automatically; Android needs the status bar inset. The pushed
      // copy sits under its own back bar instead.
      contentContainerStyle={{
        paddingTop: (Platform.OS === 'ios' || scoped ? 0 : insets.top) + t.space.s,
        paddingHorizontal: t.space.l,
        paddingBottom: 140,
      }}
      contentInsetAdjustmentBehavior={scoped ? 'never' : 'automatic'}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      keyExtractor={(r, i) => `${r.url}#${i}`}
      ListHeaderComponent={
        <View style={st.head}>
          {!scoped && (
            <View style={st.titleRow}>
              <TabTitle title={ss.title} />
            </View>
          )}
          {field}
          {scoped && (
            <View style={st.scopeRow}>
              {!!within && (
                <Chip
                  truncate
                  label={ss.within(within.title)}
                  selected
                  removable
                  onPress={() => setWithin(undefined)}
                />
              )}
              <Chip
                icon="filter"
                label={active ? ss.filtersOn(active) : ss.filters}
                selected={filtersOpen || active > 0}
                accessibilityState={{ expanded: filtersOpen, selected: active > 0 }}
                onPress={() => setFiltersOpen((v) => !v)}
              />
            </View>
          )}
          {showFilters && scopes.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={st.bleed}
              contentContainerStyle={st.chips}
            >
              {scopes.map((k) => (
                <Chip key={k} label={ss.scopes[k]} strong={scope === k} onPress={() => setScope(k)} />
              ))}
            </ScrollView>
          )}
          {showFilters && scope !== 'members' && (
            <View style={st.filters}>
              {!scoped && !!within && (
                <Chip label={ss.within(within.title)} selected removable onPress={() => setWithin(undefined)} />
              )}
              <Chip label={ss.titleOnly} selected={titleOnly} onPress={() => setTitleOnly((v) => !v)} />
              <Chip
                label={ss.byMember}
                icon="me"
                selected={byOpen}
                onPress={() => {
                  // Closing the field drops the member filter at once.
                  if (byOpen && member) setMember('');
                  setByOpen((v) => !v);
                }}
              />
              <Chip icon="filter" label={ss.moreFilters} onPress={() => setSheetOpen(true)} />
            </View>
          )}
          {scope !== 'members' && chips.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={st.bleed}
              contentContainerStyle={st.chips}
            >
              {chips.map((c) => (
                <Chip
                  key={c.key}
                  label={c.label}
                  selected
                  removable
                  onPress={() => setFilters((f) => clearFilter(f, c.key))}
                />
              ))}
            </ScrollView>
          )}
          {showFilters && scope !== 'members' && byOpen && (
            <View style={st.by}>
              <TextField
                label={ss.postedBy}
                placeholder={ss.postedByPlaceholder}
                value={byText}
                onChangeText={setByText}
                onSubmitEditing={submit}
                returnKeyType="search"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <MemberSuggestions text={byText} onPick={setByText} />
            </View>
          )}
          <Button
            testID="search-submit"
            icon="search"
            title={ss.search}
            block
            disabled={!canSearch}
            loading={scope !== 'members' && searched && q.isFetching && !q.isFetchingNextPage}
            onPress={submit}
          />
          {scope !== 'members' && searched && (
            <View style={st.filters}>
              <Chip
                label={ss.newest}
                icon="sort"
                selected={order === 'date'}
                onPress={() => setFilters((f) => ({ ...f, order: f.order === 'date' ? 'relevance' : 'date' }))}
              />
              <View style={st.flex} />
              {loaded && (
                <Text variant="subhead" color="ink3" tabular accessibilityLiveRegion="polite">
                  {ss.results(items.length, !!q.hasNextPage)}
                </Text>
              )}
            </View>
          )}
          {scope === 'members' ? (
            <MemberResults prefix={submitted} />
          ) : !searched ? (
            scoped ? (
              <Text variant="subhead" color="ink3" align="center" style={st.hint}>
                {within?.threadId ? ss.hintThread : within ? ss.hintForum : ss.startText}
              </Text>
            ) : (
              <EmptyState icon="search" title={ss.start} text={ss.startText} />
            )
          ) : q.isPending ? (
            <ResultsSkeleton />
          ) : q.isError && !q.data ? (
            <EmptyState
              icon="error"
              title={ss.error}
              text={siteMessage(q.error)}
              action={s.common.retry}
              onAction={() => void q.refetch()}
            />
          ) : !items.length ? (
            <EmptyState icon="search" title={ss.none} text={all.length ? ss.noneInScope : ss.noneText} />
          ) : null}
        </View>
      }
      renderItem={({ item, index }) => (
        <ResultRow
          result={item}
          query={submitted}
          inThread={threadScope}
          first={index === 0}
          last={index === items.length - 1}
        />
      )}
      ListFooterComponent={
        loaded && q.hasNextPage ? (
          <View style={st.more}>
            <Button
              variant="tonal"
              title={ss.moreResults}
              loading={q.isFetchingNextPage}
              disabled={q.isFetchingNextPage}
              onPress={() => void q.fetchNextPage()}
            />
          </View>
        ) : null
      }
    />
  );
  const sheet = (
    <FiltersSheet
      visible={sheetOpen}
      value={filters}
      scope={within?.threadId ? 'thread' : within?.forumId ? 'forum' : undefined}
      onApply={(f) => {
        setFilters(f);
        setSheetOpen(false);
        // "Show results" searches too, unless there's nothing to search for yet (the start text says so).
        run(false);
      }}
      onClose={() => setSheetOpen(false)}
    />
  );
  return scoped ? (
    <View style={st.scoped}>
      <ScreenHeader />
      {list}
      {sheet}
    </View>
  ) : (
    <>
      {list}
      {sheet}
    </>
  );
}

/**
 * One result. `inThread` (search scoped to one thread): no thread title or forum, the post's author, number and
 * date on top, and the snippet as the main text. Search terms are highlighted in the title and the snippet.
 */
function ResultRow({
  result,
  query,
  inThread,
  first,
  last,
}: {
  result: SearchResult;
  query: string;
  inThread: boolean;
  first: boolean;
  last: boolean;
}) {
  const t = useTheme();
  const st = useStyles();
  const when = ago(result.date);
  const postNo = result.kind.startsWith('Post') ? result.kind : ss.firstPost;
  const meta = [result.author?.name, inThread && postNo, when].filter(Boolean).join(' · ');
  const posts = result.replies !== undefined && s.common.posts(result.replies + 1);
  const open = () => {
    openResult(result);
  };
  const marked = (text: string, variant: TextVariant) =>
    splitHighlights(text, query).map((seg, i) =>
      seg.match ? (
        <Text key={i} variant={variant} weight="700" color="actionText" style={st.mark}>
          {seg.text}
        </Text>
      ) : (
        seg.text
      ),
    );
  return (
    <Pressable
      unstable_pressDelay={ROW_PRESS_DELAY}
      accessibilityRole="button"
      accessibilityLabel={(inThread
        ? [meta, result.snippet]
        : [result.kind, result.forum?.title, result.title, result.snippet, meta, posts]
      )
        .filter(Boolean)
        .join(', ')}
      onPress={open}
      style={({ pressed }) => [
        st.row,
        first && st.top,
        last && st.bottom,
        !last && st.hairline,
        pressed && { backgroundColor: t.colors.fill },
      ]}
    >
      {inThread ? (
        <View style={st.kindRow}>
          {!!result.author && <Avatar name={result.author.name} url={result.author.avatarUrl} size={28} />}
          <Text variant="footnote" color="ink2" style={st.flex}>
            {meta}
          </Text>
        </View>
      ) : (
        <>
          <View style={st.kindRow}>
            {!!result.kind && (
              <View style={st.kind}>
                <Text variant="footnote" weight="700" color="ink2">
                  {result.kind}
                </Text>
              </View>
            )}
            {!!result.forum && (
              <Text variant="footnote" weight="600" color="ink2" numberOfLines={1} style={st.flex}>
                {result.forum.title}
              </Text>
            )}
          </View>
          <Text variant="headline" weight="700">
            {marked(result.title, 'headline')}
          </Text>
        </>
      )}
      {!!result.snippet && (
        <Text variant="subhead" color={inThread ? 'ink' : 'ink2'} numberOfLines={inThread ? 6 : 3}>
          {marked(result.snippet, 'subhead')}
        </Text>
      )}
      {!inThread && (!!meta || !!posts) && (
        <View style={st.kindRow}>
          <Text variant="footnote" color="ink3" style={st.flex}>
            {meta}
          </Text>
          <PostCount replies={result.replies} />
        </View>
      )}
    </Pressable>
  );
}

function ResultsSkeleton() {
  const st = useStyles();
  return (
    <View style={st.skel}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={st.skelRow}>
          <Skeleton width="35%" height={12} />
          <Skeleton width="85%" height={18} />
          <Skeleton width="95%" height={12} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  scoped: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  head: { gap: t.space.m, paddingBottom: t.space.l },
  bleed: { marginHorizontal: -t.space.l },
  chips: { paddingHorizontal: t.space.l, paddingVertical: t.space.xs, gap: t.space.s },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.s },
  scopeRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    minHeight: t.size.buttonHeight,
    paddingHorizontal: t.space.l,
    borderRadius: t.radius.input,
    backgroundColor: t.colors.fill,
  },
  searchInput: { flex: 1, color: t.colors.ink, paddingVertical: t.space.m },
  by: { gap: t.space.s },
  hits: { borderRadius: t.radius.tile, backgroundColor: t.colors.surface, overflow: 'hidden' },
  hit: { flexDirection: 'row', alignItems: 'center', gap: t.space.m, padding: t.space.m, minHeight: t.size.touchMin },
  hint: { marginTop: t.space.xxl },
  row: { gap: t.space.xs, padding: t.space.l, backgroundColor: t.colors.surface },
  top: { borderTopLeftRadius: t.radius.rowGroup, borderTopRightRadius: t.radius.rowGroup },
  bottom: { borderBottomLeftRadius: t.radius.rowGroup, borderBottomRightRadius: t.radius.rowGroup },
  hairline: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.colors.line },
  kindRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  kind: {
    borderRadius: t.radius.chip,
    paddingHorizontal: 10,
    paddingVertical: t.space.xxs,
    backgroundColor: t.colors.fill,
  },
  mark: { backgroundColor: t.colors.actionTint },
  more: { marginTop: t.space.l, alignItems: 'center' },
  skel: { gap: t.space.l, marginTop: t.space.s },
  skelRow: { gap: t.space.s },
}));

/** Members whose names start with the submitted text; tap opens the profile. */
function MemberResults({ prefix }: { prefix: string }) {
  const t = useTheme();
  const q = useMemberSearch(prefix);
  if (prefix.trim().length < 2) return <EmptyState icon="me" title={ss.members} text={ss.membersText} />;
  if (q.isPending) return <ResultsSkeleton />;
  if (q.isError) return <EmptyState icon="error" title={ss.error} text={errorMessage(q.error)} />;
  if (!q.data.length) return <EmptyState icon="me" title={ss.noMembers} />;
  return (
    <View style={{ gap: t.space.s }}>
      {q.data.map((m) => (
        <Pressable
          unstable_pressDelay={ROW_PRESS_DELAY}
          key={m.id}
          accessibilityRole="button"
          accessibilityLabel={m.name}
          onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.id } })}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: t.space.m,
            padding: t.space.m,
            borderRadius: t.radius.rowGroup,
            backgroundColor: pressed ? t.colors.fill : t.colors.surface,
          })}
        >
          <Avatar name={m.name} url={m.avatarUrl} />
          <Text variant="headline">{m.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Members whose names start with the "Posted by" text (2+ characters, debounced); a tap fills the field. */
function MemberSuggestions({ text, onPick }: { text: string; onPick: (name: string) => void }) {
  const t = useTheme();
  const st = useStyles();
  const typed = text.trim();
  const [prefix, setPrefix] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setPrefix(typed), 300);
    return () => clearTimeout(timer);
  }, [typed]);
  const q = useMemberSearch(prefix);
  // Gone once a name is picked (or typed in full).
  const hits =
    typed.length >= 2 && !q.data?.some((m) => m.name.toLowerCase() === typed.toLowerCase())
      ? (q.data ?? []).slice(0, 5)
      : [];
  if (!hits.length) return null;
  return (
    <View style={st.hits}>
      {hits.map((m) => (
        <Pressable
          key={m.id}
          accessibilityRole="button"
          accessibilityLabel={m.name}
          onPress={() => onPick(m.name)}
          style={({ pressed }) => [st.hit, pressed && { backgroundColor: t.colors.fill }]}
        >
          <Avatar name={m.name} url={m.avatarUrl} size={t.size.avatarSm} />
          <Text variant="bodyUI" numberOfLines={1} style={st.flex}>
            {m.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
