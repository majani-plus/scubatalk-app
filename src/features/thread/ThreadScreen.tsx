import { AdCard } from '@/features/ads/AdCard';
import { SupportCard } from '@/features/support/SupportCard';
import { takeSupportCard, useSupporter } from '@/features/support/support';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  type FlatList,
  Pressable,
  Share,
  StyleSheet,
  useWindowDimensions,
  View,
  type ListViewToken,
} from 'react-native';
import { useMMKVString } from 'react-native-mmkv';
import Animated, {
  LayoutAnimationConfig,
  type SharedValue,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import type { Post } from 'scubatalk-sdk';
import { ago, count, idParam } from '@/lib/format';
import { db } from '@/sdk/client';
import {
  cachedThreadSummary,
  fetchPostPage,
  markReadInCache,
  patchThread,
  prependThreadPages,
  threadKey,
  useThread,
  useThreadOp,
} from '@/sdk/hooks';
import { errorMessage, queryClient } from '@/sdk/query';
import { guardWrite, useCanWrite, useSession } from '@/sdk/session';
import { ss } from '@/features/search/strings';
import { s, st as strings } from '@/strings';
import { makeStyles, useTheme } from '@/theme';
import {
  ActionSheet,
  Button,
  ease,
  EmptyState,
  fadeIn,
  fadeOut,
  Icon,
  IconButton,
  ms,
  PrefixChip,
  popIn,
  ScreenHeader,
  type SheetAction,
  Skeleton,
  Text,
} from '@/ui';
import { toggleBookmark } from '@/features/bookmarks/queries';
import { Composer } from '@/features/composer/ComposerScreen';
import type { SheetApi } from '@/features/composer/ComposerSheet';
import { useContentFilters } from '@/features/safety/filters';
import { PostActions } from '@/features/safety/PostActions';
import { storage } from '@/services/storage';
import {
  metaLine,
  pillPath,
  progressMap,
  quotePlan,
  readingProgress,
  type Row,
  rowKey,
  threadRows,
  threadTotal,
  wantsPageBefore,
} from './layout';
import { useLivePosts } from './live';
import { PollCard } from './PollCard';
import { ThreadRow } from '@/features/forums/ThreadRow';
import { PostCard } from './PostCard';
import { hasDraft, replyDraftKey } from './quote';
import { QuoteSheet } from './QuoteSheet';
import { maybeRequestReview, noteEngagement } from '@/features/review/review';
import { sThread } from './strings';
import { cachedWatchEmail } from './watch';
import { WhoReacted } from './WhoReacted';

/**
 * A thread, read the way forums do it (Discourse, XenForo): it opens at the first unread post (or the
 * linked one), with the first post above as a short preview and a gap row for the posts in between.
 * The reply island's outline fills with how far down you are and the "#n of N" pill says it; the pill
 * jumps to the first unread post, the latest post or the start. Tapping a quote goes to the quoted post
 * on this screen, loading earlier pages first when it's further back.
 */
export function ThreadScreen() {
  const t = useTheme();
  const sty = useStyles();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const { loggedIn } = useSession();
  const write = useCanWrite();
  // Back from a thread to a list is a natural pause: the moment the store's review prompt may show.
  // Not after the support card: one ask at a time.
  const supportAsked = useRef(false);
  useEffect(
    () => () => {
      if (!supportAsked.current) maybeRequestReview();
    },
    [],
  );
  const p = useLocalSearchParams<{ id: string; unread?: string; page?: string; post?: string }>();
  const id = idParam(p.id);
  const start = useMemo(
    () => ({ unread: p.unread === '1', page: idParam(p.page) || undefined, post: idParam(p.post) || undefined }),
    [p.unread, p.page, p.post],
  );
  const startKey = `${start.unread}:${start.page}:${start.post}`;
  const q = useThread(id, start);
  const content = useContentFilters();
  const list = useRef<FlatList<Row>>(null);
  // Until this time, pin to the end while "latest" pages arrive and rows measure; any drag releases it.
  const wantEnd = useRef(0);
  const retries = useRef(0);
  /** When the reader last started dragging: a programmatic jump stops correcting itself after that. */
  const dragAt = useRef(0);
  // Every opening starts at the top. Rows above the reader's place (post #1 loading on its own, images)
  // grow after the first frame and the list's anchoring would push the top away: hold it at 0 until the
  // reader scrolls or something scrolls on purpose.
  const pinTop = useRef(true);
  /** The post at the top of the screen, for a jump checking it has arrived. */
  const topIdRef = useRef<number>(undefined);
  const [actionsFor, setActionsFor] = useState<Post | null>(null);
  const [reactionsFor, setReactionsFor] = useState<number | null>(null);
  const [quoteFor, setQuoteFor] = useState<Post | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  // The reply composer, drawn over this screen (not the /compose route) so the thread above a half-height
  // sheet still scrolls. `n` mounts it fresh each time: it reads the saved draft (and any quote) on mount.
  const [composing, setComposing] = useState<{ n: number; quote?: number; quoteName?: string } | null>(null);
  const reply = (q?: { quote: number; quoteName: string }) => setComposing({ n: Date.now(), ...q });
  // While the half-height reply sheet is up, the thread behind it still scrolls, but none of its buttons
  // work (`inert`: posts, header): a tap anywhere there closes the sheet like Cancel, keeping the draft.
  // A native tap, so a scroll (the finger moves) never counts as one. Hidden from screen readers meanwhile;
  // they close the sheet with Cancel or the escape gesture.
  const composerSheet = useRef<SheetApi>(null);
  const inert = composing ? 'none' : 'auto';
  const closeComposer = () => composerSheet.current?.close();
  const backgroundTap = useTapGesture({
    enabled: !!composing,
    maxDistance: 10,
    onActivate: () => {
      'worklet';
      scheduleOnRN(closeComposer);
    },
  });
  const { height: winH } = useWindowDimensions();
  const [watchBusy, setWatchBusy] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Email state set here, per thread; otherwise what the cached watched list says (undefined: unknown).
  const [emailSet, setEmailSet] = useState<{ id: number; email: boolean }>();
  const setWatch = async (threadId: number, on: boolean, email = false) => {
    if (!guardWrite()) return;
    setWatchBusy(true);
    try {
      await (on ? db.threads.watch(threadId, { email }) : db.threads.unwatch(threadId));
      patchThread(threadId, (pg) => ({ ...pg, watched: on }));
      setEmailSet({ id: threadId, email: on && email });
      void queryClient.invalidateQueries({ queryKey: ['watched'] });
      void queryClient.invalidateQueries({ queryKey: ['feed', 'watched'] });
    } catch (e) {
      Alert.alert(strings.thread.watchFailed, errorMessage(e));
    } finally {
      setWatchBusy(false);
    }
  };

  const pages = useMemo(() => q.data?.pages ?? [], [q.data]);
  const first = pages[0];
  const last = pages.at(-1);
  const threadId = first?.id ?? id;
  const watchEmail = emailSet?.id === threadId ? emailSet.email : cachedWatchEmail(threadId);
  const watchActions: SheetAction[] = !first
    ? []
    : first.watched
      ? [
          ...(watchEmail !== true
            ? [{ icon: 'messages' as const, label: sThread.emailOn, run: () => void setWatch(first.id, true, true) }]
            : []),
          ...(watchEmail !== false
            ? [{ icon: 'watch' as const, label: sThread.emailOff, run: () => void setWatch(first.id, true, false) }]
            : []),
          { icon: 'close', label: sThread.unwatch, destructive: true, run: () => void setWatch(first.id, false) },
        ]
      : [
          { icon: 'watch', label: sThread.watchAlerts, run: () => void setWatch(first.id, true, false) },
          { icon: 'messages', label: sThread.watchEmail, run: () => void setWatch(first.id, true, true) },
        ];
  const focusPostId = pages.find((x) => x.focusPostId)?.focusPostId;

  // Where this opening landed, taken once from fresh data. Every opening starts at the top with post #1,
  // then the gap row. A linked post (alert, search, quote, shared link) comes right below the gap, with a
  // short ring on it; the posts before it on its page wait behind the gap. A plain opening (feed, forum
  // list) shows the first unread post onward, under a "New" divider, or the last page (`openingPlan`).
  // Cached data from an earlier visit may point elsewhere, so a stale cache waits for the refetch.
  // `top`: "Jump to start" read from the top.
  const opening = pages.find((x) => x.opening)?.opening;
  const [landing, setLanding] = useState<{ key: string; cut?: number; top?: boolean; ring?: number }>();
  const landed = landing?.key === startKey;
  if (!landed && q.data && !q.isFetching) {
    const unreadCut = opening === 'unread' && (pages[0]?.totalPages ?? 1) > 1 ? focusPostId : undefined;
    setLanding({
      key: startKey,
      cut: start.post ? focusPostId : unreadCut,
      ring: start.post ? focusPostId : undefined,
    });
  }
  const needsLanding = !start.page;
  const cut = landed ? landing.cut : undefined;

  // Post #1 isn't on later pages: fetch it on its own so the thread always starts with it.
  const hasOp = pages.some((pg) => pg.items.some((x) => x.position === 1));
  const opWanted = !!first && first.page > 1 && !hasOp;
  const opQ = useThreadOp(threadId, opWanted);
  // A placeholder holds the first post's place while it loads; if it can't load, the thread starts at the gap.
  const opWaiting = opWanted && opQ.isPending;
  // Came for a later post (unread, a link, a page): the first post stays a preview until tapped.
  const collapseOp = (!!start.post || (start.page ?? 1) > 1) && !landing?.top;
  const newFirst = opening === 'unread' && !!cut;
  const { rows, hidden, op, endAds } = useMemo(() => {
    const r = threadRows({ pages, op: opQ.data, cut, collapseOp, newFirst });
    return opWaiting ? r : { ...r, rows: r.rows.filter((x) => x.kind !== 'op-loading') };
  }, [pages, opQ.data, opWaiting, cut, collapseOp, newFirst]);
  // A plain opening at a last page with under 3 posts of its own: the page before it too, once it's in.
  const wantBefore = landed && opening === 'last' && pages.length === 1 && !!first && wantsPageBefore(first);
  // The list's scroll anchor (never the first post's preview): the post below the gap row, so "Show
  // earlier" (and a quote's earlier pages) add posts above the reader's post without moving it; the reader
  // scrolls up to them. While the opening's page-before is on its way the list sits at the top on the gap
  // row instead, so that page goes in below it with nothing moving. Native reads the anchor before it
  // applies a change, so it's set well before any rows arrive (it changes on a fetch's start, not its end).
  // `free`: the reader has scrolled or asked for earlier posts in this opening.
  const [freeKey, setFreeKey] = useState<string>();
  const free = freeKey === startKey;
  const setFree = () => setFreeKey(startKey);
  const gapAt = rows.findIndex((r) => r.kind === 'gap');
  // After "Show earlier": the reader's post, kept where it is until they scroll or something scrolls on purpose.
  // Otherwise the anchor would be whichever row peeks in at the top edge, possibly a new post that then
  // resizes as its images load and moves the reader with it.
  // It takes over only once the new rows are in: the list keeps its rendered window around the reader's post
  // by watching the anchor index's row change, which a moving anchor index would hide.
  const [kept, setKept] = useState<string>();
  const keepNext = useRef<string>(undefined);
  useEffect(() => {
    const k = keepNext.current;
    keepNext.current = undefined;
    if (k) setKept(k);
  }, [rows]);
  const keptAt = kept ? rows.findIndex((r) => rowKey(r) === kept) : -1;
  const minIndexForVisible = keptAt >= 0 ? keptAt : (free || !wantBefore) && gapAt >= 0 ? gapAt + 1 : 1;
  const anchor = useMemo(() => ({ minIndexForVisible }), [minIndexForVisible]);
  useEffect(() => {
    if (wantBefore && !q.isFetchingPreviousPage) void q.fetchPreviousPage();
  }, [wantBefore]); // eslint-disable-line react-hooks/exhaustive-deps
  // Locked thread, or an account still awaiting approval: the site offers no reply box.
  const cantReply = loggedIn && ((!!first && !first.canReply) || !write.ok);
  const [draftRaw] = useMMKVString(replyDraftKey(threadId), storage);
  const draft = loggedIn && !cantReply && hasDraft(draftRaw);

  // Where the reader is: the top post on screen (past the first post's preview), and whether the thread's
  // last post is in view.
  const [view, setView] = useState<{ top?: number; topId?: number; lastId?: number; lastIndex?: number }>({});
  // After a quote jump: the way back to where the reader was (`from`), until they scroll away from the
  // quoted post (`target`) or use it. `seen`: the target has come into view since the jump.
  const [back, setBack] = useState<{
    fromId: number;
    fromPos: number;
    target: number;
    seen?: boolean;
    /** Where the list was: its offset, the top post's row index, and that post's distance below the top edge. */
    y: number;
    index: number;
    rel?: number;
  }>();
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const posts = viewableItems.flatMap((v) => {
      const r = v.item as Row | undefined;
      return r?.kind === 'post' ? [r] : [];
    });
    const top = posts.find((r) => !r.collapsed) ?? posts[0];
    const ids = posts.map((r) => r.post.id);
    setBack((b) => (!b ? b : ids.includes(b.target) ? (b.seen ? b : { ...b, seen: true }) : b.seen ? undefined : b));
    // Only the header or footer (similar threads) on screen: the reader is still where the posts left off.
    if (!posts.length) return;
    topIdRef.current = top?.post.id;
    const next = {
      top: top?.post.position,
      topId: top?.post.id,
      lastId: posts.at(-1)?.post.id,
      lastIndex: viewableItems.at(-1)?.index ?? undefined,
    };
    setView((v) =>
      v.top === next.top && v.topId === next.topId && v.lastId === next.lastId && v.lastIndex === next.lastIndex
        ? v
        : next,
    );
  }, []);
  const total = threadTotal(pages);
  const lastRow = rows.at(-1);
  const atEnd = !!last && last.page >= last.totalPages && lastRow?.kind === 'post' && view.lastId === lastRow.post.id;
  const here = atEnd && total?.exact ? total.n : (view.top ?? 1);
  const multiPage = !!last && last.totalPages > 1;
  // The site's "Similar threads", after the thread's last post (not this one, and only what the filters allow).
  const similar =
    last && last.page >= last.totalPages
      ? last.similar?.filter((x) => x.id !== threadId && !content.hides(x.author?.id, x.title))
      : undefined;

  // Reaching the end reads the thread: clear its New badge in the lists behind (the site already has).
  useEffect(() => {
    if (atEnd) markReadInCache(threadId, ['forum', 'feed', 'watched']);
    if (atEnd) noteEngagement('threadFinished', threadId);
  }, [atEnd, threadId]);

  const { canAsk } = useSupporter();
  const [supportCard, setSupportCard] = useState(false);
  const posts = total?.n ?? 0;
  useEffect(() => {
    if (!atEnd || !canAsk || supportAsked.current || !takeSupportCard(posts)) return;
    supportAsked.current = true;
    setSupportCard(true);
  }, [atEnd, canAsk, posts]);

  const firstUnread = rows.findIndex((r) => r.kind === 'post' && !r.collapsed && r.post.unread);
  // Unread posts below the fold: a pill offers them (the screen never scrolls there by itself).
  const divider = rows.findIndex((r) => r.kind === 'divider');
  const newCount = divider < 0 ? 0 : rows.filter((r) => r.kind === 'post' && !r.collapsed && r.post.unread).length;
  const newBelow = divider >= 0 && view.lastIndex !== undefined && divider > view.lastIndex && !composing;
  // Posts that arrived while the thread was open (on its last page): a pill offers them while they're below.
  const live = useLivePosts(threadKey(id, start), !!last && last.page >= last.totalPages);
  // The first of them still in the list (a reload can replace them all; then there's nothing to offer).
  const liveIndex = live.arrived.length
    ? rows.findIndex((r) => r.kind === 'post' && live.arrived.includes(r.post.id))
    : -1;
  const liveSeen =
    live.arrived.length > 0 && (liveIndex < 0 || (view.lastIndex !== undefined && view.lastIndex >= liveIndex));
  const liveBelow = liveIndex >= 0 && !liveSeen && !composing;
  const liveSeenNow = live.seen;
  useEffect(() => {
    if (liveSeen) liveSeenNow();
  }, [liveSeen, liveSeenNow]);
  const scrollTo = (index: number) => {
    setKept(undefined);
    pinTop.current = false;
    retries.current = 0;
    wantEnd.current = 0;
    list.current?.scrollToIndex({ index, viewPosition: 0, animated: !reduce });
  };
  // A jump to a row that may be far away (quote, back): glide when it's near; far, cut straight there (an
  // animated scroll over rows not drawn yet shows blank space and stops short). Rows above the target
  // measure as they draw and push it, so it re-aims until the target is the top post on screen (8 s at
  // most), unless the reader takes over.
  const jumpTo = (index: number, postId?: number, done?: (arrived: boolean) => void, glide = true) => {
    setKept(undefined);
    pinTop.current = false;
    retries.current = 0;
    wantEnd.current = 0;
    const near = glide && view.lastIndex !== undefined && Math.abs(index - view.lastIndex) <= 6;
    const go = (animated: boolean) => list.current?.scrollToIndex({ index, viewPosition: 0, animated });
    go(near && !reduce);
    const at = Date.now();
    const settle = () => {
      const arrived = !!postId && topIdRef.current === postId;
      if (arrived || dragAt.current > at || Date.now() - at > 8000) return done?.(arrived);
      // Each pass may land on rows not measured yet: let the failure handler estimate again every time.
      retries.current = 0;
      go(false);
      setTimeout(settle, 150);
    };
    setTimeout(settle, near ? 600 : 80);
  };

  // The veil: while the list cuts to a far row (a quote's earlier pages, posts behind the gap, back) it
  // dips out, moves to its target unseen while rows above it measure, then comes back: no visible
  // jumping. A blink, not a fade-through (VEIL). Opacity only; under Reduce Motion it cuts.
  const veil = useSharedValue(1);
  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.get() }));
  const showList = () => veil.set(reduce ? 1 : withTiming(1, { duration: VEIL.in, easing: ease.out }));
  const hideList = () =>
    new Promise<void>((done) => {
      veil.set(reduce ? 0 : withTiming(0, { duration: VEIL.out, easing: ease.out }));
      setTimeout(done, reduce ? 0 : VEIL.out);
      // Never left hidden: a jump gives up after 8 s; if anything goes wrong the list still comes back.
      setTimeout(showList, 9000);
    });

  // Where the reader was before a quote jump, for the "Back to #n" pill: the scroll offset and the top
  // post, with how far that post sits below the list's top edge (measured on screen).
  const rowViews = useRef(new Map<string, ComponentRef<typeof View>>());
  const listBox = useRef<ComponentRef<typeof View>>(null);
  const rememberPlace = (target: number) => {
    const fromId = view.topId;
    const fromPos = view.top;
    if (!fromId || !fromPos) return;
    const index = rows.findIndex((r) => r.kind === 'post' && r.post.id === fromId);
    setBack({ fromId, fromPos, target, y: scrollY.get(), index });
    const row = rowViews.current.get(String(fromId));
    const box = listBox.current;
    if (row && box)
      row.measureInWindow((_x, rowY) =>
        box.measureInWindow((_x2, boxY) => setBack((b) => (b?.fromId === fromId ? { ...b, rel: rowY - boxY } : b))),
      );
  };
  // Back: nothing added above the reader since (same row index), so the old offset is still exact. Rows
  // were added above: put the post back where it sat on screen, under the veil.
  const goBack = async () => {
    const b = back;
    setBack(undefined);
    if (!b) return;
    setKept(undefined);
    const index = rows.findIndex((r) => r.kind === 'post' && r.post.id === b.fromId);
    if (index < 0) return;
    pinTop.current = false;
    wantEnd.current = 0;
    if (index === b.index) {
      const near = view.lastIndex !== undefined && Math.abs(index - view.lastIndex) <= 6;
      return list.current?.scrollToOffset({ offset: b.y, animated: near && !reduce });
    }
    await hideList();
    jumpTo(
      index,
      b.fromId,
      (arrived) => {
        // The post is at the top edge now; slide by where it sat below the edge before.
        if (arrived && b.rel !== undefined)
          list.current?.scrollToOffset({ offset: scrollY.get() - b.rel, animated: false });
        requestAnimationFrame(showList);
      },
      false,
    );
  };
  const reveal = () => setLanding({ key: startKey, cut: undefined });
  // The earlier posts go in above the reader, who stays exactly where they are (the list anchors on the
  // post below the gap) and scrolls up to read them. Nothing re-pins the list to the top or the end.
  // The earlier posts go in above the reader, who stays exactly where they are (the list anchors on the
  // post below the gap) and scrolls up to read them. Nothing re-pins the list to the top or the end.
  const showEarlier = () => {
    pinTop.current = false;
    wantEnd.current = 0;
    setFree();
    const below = rows[gapAt + 1];
    keepNext.current = below && rowKey(below);
    // The new anchor reaches the list a frame before the new rows (a fetch takes longer anyway).
    if (hidden > 0) requestAnimationFrame(reveal);
    else void q.fetchPreviousPage();
  };
  const toStart = () => {
    setKept(undefined);
    if (first?.page === 1) {
      setLanding({ key: startKey, top: true });
      wantEnd.current = 0;
      list.current?.scrollToOffset({ offset: 0, animated: true });
    } else router.setParams({ id: String(threadId), page: '1', unread: undefined, post: undefined });
  };
  const contentH = useSharedValue(0);
  const viewH = useSharedValue(0);
  /** Height of what follows the last post (ads, similar threads). */
  const footerH = useSharedValue(0);
  // The last post at the bottom of the screen: ads and similar threads come after it.
  const scrollToLast = () =>
    list.current?.scrollToOffset({ offset: Math.max(0, contentH.get() - footerH.get() - viewH.get()) });
  const toLatest = async () => {
    if (!last) return;
    setKept(undefined);
    wantEnd.current = Date.now() + 8000;
    if (last.totalPages - last.page > 2) {
      // ponytail: far from the end, reopen at the last page ("Show earlier" pages back) instead of fetching every page.
      router.setParams({ id: String(last.id), page: String(last.totalPages), unread: undefined, post: undefined });
      return;
    }
    scrollToLast();
    let r: { hasNextPage: boolean; isError: boolean } = q;
    while (r.hasNextPage && !r.isError) r = await q.fetchNextPage();
    scrollToLast();
  };
  // Tapping a quote goes to the quoted post here, with a short ring on it. Not in the list: it's either
  // loaded but behind the gap row (show the earlier posts), or on an earlier page. The site says which
  // page (one request); up to QUOTE_MAX_PAGES load one at a time, then the list scrolls up to it. Further
  // back, the screen reopens at the post with the gap row above it.
  const [seek, setSeek] = useState<{ id: number; loading?: boolean }>();
  const [flash, setFlash] = useState<{ id: number; n: number }>();
  // The ring starts as the scroll arrives (a row mounted off screen would otherwise play it unseen), and
  // is cleared once it has played, so a row remounting later doesn't replay it.
  const ringPost = (postId: number, delay: number) => {
    const n = Date.now();
    setTimeout(() => setFlash({ id: postId, n }), delay);
    setTimeout(() => setFlash((f) => (f?.n === n ? undefined : f)), delay + 1800);
  };
  // An opening at a linked post rings it once the list is up.
  useEffect(() => {
    if (landing?.ring) ringPost(landing.ring, 500);
  }, [landing?.ring]);
  const land = (index: number, postId: number) => {
    jumpTo(index, postId);
    ringPost(postId, 400);
  };
  // The sought post has arrived in the (veiled) list: after a frame for the new rows to lay out, cut to
  // it, let it settle, then lift the veil and ring it.
  const [go, setGo] = useState<{ index: number; id: number }>();
  const found = seek && !seek.loading ? rows.findIndex((r) => r.kind === 'post' && r.post.id === seek.id) : -1;
  if (seek && found >= 0) {
    setSeek(undefined);
    setGo({ index: found, id: seek.id });
  }
  useEffect(() => {
    if (!go) return;
    const arrive = () => {
      showList();
      ringPost(go.id, 120);
      setGo(undefined);
    };
    const frame = requestAnimationFrame(() => jumpTo(go.index, go.id, arrive, false));
    return () => cancelAnimationFrame(frame);
  }, [go]); // eslint-disable-line react-hooks/exhaustive-deps
  const openPostAlone = (postId: number, thread = threadId) =>
    router.push({ pathname: '/thread/[id]', params: { id: thread, post: postId } });
  const quote = async (postId: number) => {
    if (seek) return; // one at a time
    rememberPlace(postId);
    const i = rows.findIndex((r) => r.kind === 'post' && r.post.id === postId);
    if (i >= 0) return land(i, postId);
    if (!first) return;
    // Loaded, behind the gap row: show those posts (under the veil) and go.
    if (pages.some((pg) => pg.items.some((x) => x.id === postId))) {
      await hideList();
      reveal();
      return setSeek({ id: postId });
    }
    // Earlier pages: the reader keeps reading while they load (nothing moves), then the list changes once.
    setSeek({ id: postId, loading: true });
    AccessibilityInfo.announceForAccessibility(sThread.loadingEarlier);
    try {
      const at = await fetchPostPage(postId);
      const plan = quotePlan(at, threadId, first.page);
      if (plan.kind !== 'load') {
        setSeek(undefined);
        setBack(undefined); // the screen reopens elsewhere: nothing to go back to here
        if (plan.kind === 'other') return openPostAlone(postId, at.thread);
        return router.setParams({ id: String(threadId), post: String(postId), page: undefined, unread: undefined });
      }
      // One page at a time (never fanned out), added together at the end.
      const added = await prependThreadPages(threadKey(id, start), threadId, at.page, hideList);
      if (!added) throw new Error('thread changed while loading');
      reveal();
      setSeek({ id: postId });
    } catch {
      showList();
      setSeek(undefined);
      setBack(undefined);
      openPostAlone(postId);
    }
  };

  // Reading progress follows the scroll position on the UI thread (see `readingProgress`), over a map of
  // where each row sits, rebuilt in JS as rows arrive and measure.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
    contentH.set(e.contentSize.height);
    viewH.set(e.layoutMeasurement.height);
  });
  const rowH = useRef(new Map<string, number>());
  const headH = useRef(0);
  const totalN = total?.n ?? 0;
  const map = useSharedValue(progressMap([], new Map(), 0, 0, 0));
  const remap = () =>
    map.set(progressMap(rows, rowH.current, headH.current ? headH.current + t.space.m : 0, t.space.m, totalN));
  useEffect(remap, [rows, totalN]); // eslint-disable-line react-hooks/exhaustive-deps
  const measured = (key: string, h: number) => {
    if (rowH.current.get(key) === h) return;
    rowH.current.set(key, h);
    remap();
  };
  const readProgress = useDerivedValue(() =>
    readingProgress(scrollY.get(), viewH.get(), contentH.get() - footerH.get(), map.get()),
  );
  // The outline brightens while the reader scrolls (drag or fling) and fades to faint a moment after it
  // stops. Under Reduce Motion it holds one level.
  const outline = useSharedValue(reduce ? OUTLINE.still : OUTLINE.rest);
  const outlineOn = () => !reduce && outline.set(withTiming(OUTLINE.on, { duration: ms.press, easing: ease.out }));
  const outlineOff = () =>
    !reduce && outline.set(withDelay(900, withTiming(OUTLINE.rest, { duration: 600, easing: ease.inOut })));
  useEffect(() => outline.set(reduce ? OUTLINE.still : OUTLINE.rest), [reduce, outline]);

  // "author · 26 Nov · 54 replies · 1.2K views". Replies: exact once the last page is in, else the list
  // row's count; views only from the list row the reader came from (the thread page doesn't show them).
  const summary = useMemo(() => cachedThreadSummary(threadId), [threadId]);
  const replyCount = total?.exact ? total.n - 1 : summary?.replies;
  const views = summary?.views;
  const meta = (spoken: boolean) => {
    const n = (v: number) => (spoken ? v.toLocaleString() : count(v));
    const parts = [
      first?.author?.name,
      ago(first?.startDate),
      replyCount !== undefined && strings.thread.replies(replyCount, n(replyCount)),
      views !== undefined && strings.thread.views(views, n(views)),
    ];
    return spoken ? parts.filter(Boolean).join(', ') : metaLine(parts);
  };
  const header = first && (
    <View
      style={sty.head}
      pointerEvents={inert}
      onLayout={(e) => {
        headH.current = e.nativeEvent.layout.height;
        remap();
      }}
    >
      <View style={sty.crumbs}>
        {!!first.forum && (
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              router.push({ pathname: '/forum/[id]', params: { id: first.forum!.id, title: first.forum!.title } })
            }
            hitSlop={8}
          >
            <Text variant="subhead" weight="600" color="link">
              {first.forum.title} ›
            </Text>
          </Pressable>
        )}
        {!!first.prefix && <PrefixChip label={first.prefix} />}
      </View>
      <Text variant="title2" accessibilityRole="header">
        {first.title}
      </Text>
      <View style={sty.metaRow}>
        <Text variant="footnote" color="ink2" style={sty.flex} accessibilityLabel={meta(true)}>
          {meta(false)}
        </Text>
        {loggedIn && (
          <Button
            small
            variant="tonal"
            icon="watch"
            loading={watchBusy}
            title={
              first.watched ? (watchEmail ? sThread.watchingEmail : strings.thread.watching) : strings.thread.watch
            }
            accessibilityState={{ checked: first.watched }}
            accessibilityHint={sThread.watchOptions}
            onPress={() => setWatchOpen(true)}
          />
        )}
      </View>
      {!!first.poll && <PollCard threadId={first.id} poll={first.poll} />}
    </View>
  );

  const renderItem = ({ item }: { item: Row }) => (
    <View
      ref={(v) => {
        const k = rowKey(item);
        if (v) rowViews.current.set(k, v);
        else rowViews.current.delete(k);
      }}
      pointerEvents={inert}
      onLayout={(e) => measured(rowKey(item), e.nativeEvent.layout.height)}
    >
      {renderRow(item)}
    </View>
  );
  const renderRow = (item: Row) => {
    switch (item.kind) {
      case 'op-loading':
        return <Skeleton height={120} radius={t.radius.post} />;
      case 'gap':
        return (
          <View style={sty.gap}>
            <View style={sty.gapLabel}>
              <View style={sty.hairMuted} />
              <Text variant="footnote" weight="600" color="ink2">
                {strings.thread.earlier(item.count)}
              </Text>
              <View style={sty.hairMuted} />
            </View>
            <View style={sty.gapButtons}>
              <Button
                small
                variant="tonal"
                icon="up"
                title={strings.thread.showEarlier}
                loading={q.isFetchingPreviousPage}
                onPress={showEarlier}
              />
              <Button small variant="plain" title={strings.thread.toStart} onPress={toStart} />
            </View>
          </View>
        );
      case 'ad':
        return <AdCard ads={item.ads} path={`/threads/${threadId}/`} />;
      case 'divider':
        return (
          <View style={sty.divider} accessibilityRole="header">
            <View style={sty.hair} />
            <Text variant="footnote" weight="700" color="actionText">
              {strings.thread.newSince}
            </Text>
            <View style={sty.hair} />
          </View>
        );
      default:
        return (
          <PostCard
            post={item.post}
            collapsed={item.collapsed}
            isOp={item.post.author.id === first?.author?.id}
            onQuotePress={quote}
            onMore={setActionsFor}
            onReactionsPress={(post) => setReactionsFor(post.id)}
            flash={flash?.id === item.post.id ? flash.n : 0}
            replyDisabled={cantReply}
            onReply={(post) => reply({ quote: post.id, quoteName: post.author.name })}
          />
        );
    }
  };

  // Up, then down, then the rest.
  const jumps = [
    { icon: 'up' as const, label: strings.thread.jumpStart, run: toStart },
    { icon: 'down' as const, label: strings.thread.jumpLatest, run: () => void toLatest() },
    ...(firstUnread > 0
      ? [{ icon: 'down' as const, label: strings.thread.jumpUnread, run: () => scrollTo(firstUnread) }]
      : []),
  ];

  // Cached thread: everything is just there. Loaded after the skeleton: posts and the pill fade in.
  return (
    <View style={sty.screen}>
      <LayoutAnimationConfig skipEntering>
        {/* While replying, everything above the sheet is background: it scrolls, a tap closes the sheet. */}
        <GestureDetector gesture={backgroundTap}>
          <View
            style={sty.flex}
            accessibilityElementsHidden={!!composing}
            importantForAccessibility={composing ? 'no-hide-descendants' : 'auto'}
          >
            <View pointerEvents={inert}>
              <ScreenHeader
                actions={
                  <>
                    {/* XenForo bookmarks are per post: the thread's bookmark is its first post's. */}
                    {loggedIn && !!op && (
                      <IconButton
                        icon="bookmark"
                        filled={op.bookmarked}
                        // Android's icons have no filled form: colour carries the state there.
                        color={op.bookmarked ? 'actionText' : 'ink'}
                        label={op.bookmarked ? strings.thread.removeThreadBookmark : strings.thread.bookmarkThread}
                        accessibilityState={{ checked: op.bookmarked }}
                        onPress={() => void toggleBookmark(op)}
                      />
                    )}
                    {!!first && (
                      <IconButton
                        icon="search"
                        label={ss.searchThread}
                        onPress={() =>
                          router.push({
                            pathname: '/search-in',
                            params: { thread: first.id, within: first.title },
                          } as unknown as Href)
                        }
                      />
                    )}
                    <IconButton
                      icon="share"
                      label="Share"
                      onPress={() =>
                        first && void Share.share({ url: first.url, message: `${first.title}\n${first.url}` })
                      }
                    />
                    {loggedIn && !!first?.canEditTitle && (
                      <IconButton icon="more" label={sThread.threadOptions} onPress={() => setMenuOpen(true)} />
                    )}
                  </>
                }
              />
            </View>
            {q.isPending || (needsLanding && !landed && !q.isError) ? (
              <PostsSkeleton />
            ) : q.isError && !q.data ? (
              <EmptyState
                icon="error"
                title={errorMessage(q.error)}
                action={s.common.retry}
                onAction={() => void q.refetch()}
              />
            ) : (
              <Animated.View entering={fadeIn} style={sty.flex}>
                <Animated.View ref={listBox} style={[sty.flex, veilStyle]}>
                  <Animated.FlatList
                    ref={list}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    onLayout={(e) => viewH.set(e.nativeEvent.layout.height)}
                    data={rows}
                    keyExtractor={rowKey}
                    extraData={inert}
                    ListHeaderComponent={header}
                    contentContainerStyle={{
                      paddingHorizontal: t.space.l,
                      // While replying, the last posts can scroll up above the half-height sheet.
                      paddingBottom: composing ? winH * 0.6 : insets.bottom + 110,
                      gap: t.space.m,
                    }}
                    // Keeps the first row on screen from `anchor` on where it is when rows are added above it.
                    maintainVisibleContentPosition={anchor}
                    initialNumToRender={6}
                    windowSize={7}
                    onViewableItemsChanged={onViewable}
                    viewabilityConfig={viewability}
                    // Without getItemLayout, scrollToIndex on an unmeasured row only reports failure and doesn't move.
                    // Retrying the same call never measures it, and an average-height guess can keep landing on the
                    // same rows (tall posts): step to the furthest measured row instead, which draws the next ones,
                    // then try again. Each round gets closer.
                    onScrollToIndexFailed={(e) => {
                      if (retries.current++ > 12) return;
                      list.current?.scrollToIndex({
                        index: e.highestMeasuredFrameIndex,
                        viewPosition: 0,
                        animated: false,
                      });
                      setTimeout(
                        () => list.current?.scrollToIndex({ index: e.index, viewPosition: 0, animated: false }),
                        100,
                      );
                    }}
                    onContentSizeChange={(_, h) => {
                      contentH.set(h);
                      if (Date.now() < wantEnd.current) scrollToLast();
                      else if (pinTop.current) list.current?.scrollToOffset({ offset: 0, animated: false });
                    }}
                    onScrollBeginDrag={() => {
                      keepNext.current = undefined;
                      setKept(undefined);
                      wantEnd.current = 0;
                      pinTop.current = false;
                      dragAt.current = Date.now();
                      setFree();
                      outlineOn();
                    }}
                    // A fling follows the drag's end: it keeps the outline up until it stops.
                    onScrollEndDrag={outlineOff}
                    onMomentumScrollBegin={outlineOn}
                    onMomentumScrollEnd={outlineOff}
                    onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && void q.fetchNextPage()}
                    onEndReachedThreshold={0.6}
                    renderItem={renderItem}
                    ListFooterComponent={
                      q.isFetchingNextPage ? (
                        <Skeleton height={120} radius={t.radius.post} />
                      ) : (
                        <View
                          style={sty.after}
                          onLayout={(e) => {
                            footerH.set(e.nativeEvent.layout.height);
                            if (Date.now() < wantEnd.current) scrollToLast();
                          }}
                        >
                          {supportCard && <SupportCard onClose={() => setSupportCard(false)} />}
                          {endAds.length > 0 && <AdCard ads={endAds} path={`/threads/${threadId}/`} />}
                          {!!similar?.length && (
                            <View style={sty.similar}>
                              <Text variant="headline" weight="700" accessibilityRole="header">
                                {sThread.similarThreads}
                              </Text>
                              <View>
                                {similar.map((x, i) => (
                                  <ThreadRow
                                    key={x.id}
                                    thread={x}
                                    first={i === 0}
                                    last={i === similar.length - 1}
                                    showForum
                                  />
                                ))}
                              </View>
                            </View>
                          )}
                        </View>
                      )
                    }
                  />
                </Animated.View>
                {!!back && !seek && !go && !composing && (
                  <Animated.View
                    entering={popIn(reduce)}
                    exiting={fadeOut}
                    style={[sty.newPill, { bottom: insets.bottom + 84 }]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={sThread.backToLabel(back.fromPos)}
                      onPress={() => void goBack()}
                      hitSlop={8}
                      style={({ pressed }) => [sty.newPillInner, pressed && sty.jumpPressed]}
                    >
                      <Icon name="down" size={16} color="onNavy" />
                      <Text variant="subhead" weight="700" color="onNavy">
                        {sThread.backTo(back.fromPos)}
                      </Text>
                    </Pressable>
                  </Animated.View>
                )}
                {newBelow && !back && (
                  <Animated.View
                    entering={popIn(reduce)}
                    exiting={fadeOut}
                    style={[sty.newPill, { bottom: insets.bottom + 84 }]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={sThread.jumpNewLabel(newCount)}
                      onPress={() => scrollTo(divider)}
                      hitSlop={8}
                      style={({ pressed }) => [sty.newPillInner, pressed && sty.jumpPressed]}
                    >
                      <Icon name="down" size={16} color="onNavy" />
                      <Text variant="subhead" weight="700" color="onNavy">
                        {sThread.jumpNew(newCount)}
                      </Text>
                    </Pressable>
                  </Animated.View>
                )}
                {liveBelow && !back && !newBelow && (
                  <Animated.View
                    entering={popIn(reduce)}
                    exiting={fadeOut}
                    style={[sty.newPill, { bottom: insets.bottom + 84 }]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={sThread.livePostsLabel(live.arrived.length)}
                      onPress={() => scrollTo(liveIndex)}
                      hitSlop={8}
                      style={({ pressed }) => [sty.newPillInner, pressed && sty.jumpPressed]}
                    >
                      <Icon name="down" size={16} color="onNavy" />
                      <Text variant="subhead" weight="700" color="onNavy">
                        {sThread.livePosts(live.arrived.length)}
                      </Text>
                    </Pressable>
                  </Animated.View>
                )}
                {seek?.loading && (
                  <Animated.View entering={fadeIn} exiting={fadeOut} style={sty.seek} pointerEvents="none">
                    <ActivityIndicator size="small" color={t.colors.ink2} />
                    <Text variant="footnote" weight="600" color="ink2">
                      {sThread.loadingEarlier}
                    </Text>
                  </Animated.View>
                )}
              </Animated.View>
            )}
          </View>
        </GestureDetector>
        {/* Under the reply sheet while composing: hidden, so a screen reader can't land on it there. */}
        <View
          style={[sty.replyBar, { bottom: insets.bottom + t.space.s }]}
          importantForAccessibility={composing ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={!!composing}
        >
          {multiPage && !!total && <ReadingOutline progress={readProgress} strength={outline} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={draft ? strings.thread.continueDraftLabel : undefined}
            accessibilityState={{ disabled: cantReply }}
            disabled={cantReply}
            // Under the sheet while composing; a press then (if one ever reaches it) is ignored, never passed on.
            onPress={() => !composing && (loggedIn ? reply() : router.push('/login'))}
            style={sty.replyField}
          >
            <Icon name={cantReply ? 'lock' : draft ? 'edit' : 'reply'} size={18} color={draft ? 'link' : 'ink3'} />
            {/* Two lines, not an ellipsis, at large text sizes: the island grows a little instead. */}
            <Text variant="bodyUI" color={draft ? 'link' : 'ink3'} numberOfLines={2} style={sty.flex}>
              {!loggedIn
                ? strings.thread.logInToReply
                : !write.ok
                  ? write.reason
                  : cantReply
                    ? strings.thread.cantReply
                    : draft
                      ? strings.thread.continueDraft
                      : strings.thread.writeReply}
            </Text>
            {draft && <View style={sty.draftDot} />}
          </Pressable>
          {multiPage && !!total && (
            <Animated.View entering={popIn(reduce)}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.thread.positionLabel(here, total.n, total.exact)}
                onPress={() => !composing && setJumpOpen(true)}
                style={({ pressed }) => [sty.jump, pressed && sty.jumpPressed]}
              >
                {/* "#81/98": where you are leads; the total is smaller and muted. */}
                <Text variant="subhead" weight="700" color="ink" tabular>
                  {strings.thread.position(here)}
                  <Text variant="footnote" weight="600" color="ink3" tabular>
                    {strings.thread.positionOf(total.n, total.exact)}
                  </Text>
                </Text>
              </Pressable>
            </Animated.View>
          )}
        </View>
      </LayoutAnimationConfig>
      <PostActions
        post={actionsFor}
        threadId={threadId}
        onClose={() => setActionsFor(null)}
        onQuotePart={loggedIn && !cantReply ? setQuoteFor : undefined}
      />
      <WhoReacted postId={reactionsFor} onClose={() => setReactionsFor(null)} />
      <QuoteSheet post={quoteFor} threadId={threadId} onClose={() => setQuoteFor(null)} onReply={reply} />
      <ActionSheet visible={jumpOpen} actions={jumps} cancel={s.common.cancel} onClose={() => setJumpOpen(false)} />
      <ActionSheet
        visible={watchOpen}
        actions={watchActions}
        cancel={s.common.cancel}
        onClose={() => setWatchOpen(false)}
      />
      <ActionSheet
        visible={menuOpen}
        actions={[
          {
            icon: 'edit',
            label: sThread.editThread,
            run: () => {
              if (guardWrite()) router.push({ pathname: '/thread-edit', params: { id: threadId } } as unknown as Href);
            },
          },
        ]}
        cancel={s.common.cancel}
        onClose={() => setMenuOpen(false)}
      />
      {composing && (
        <Animated.View exiting={fadeOut} style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Composer
            key={composing.n}
            inline
            sheetRef={composerSheet}
            params={{
              mode: 'reply',
              id: String(threadId),
              ...(composing.quote && { quote: String(composing.quote), quoteName: composing.quoteName }),
            }}
            // Only this composer's own close clears it (a late close timer never takes a newer one down).
            onDone={() => setComposing((c) => (c?.n === composing.n ? null : c))}
          />
        </Animated.View>
      )}
    </View>
  );
}

const viewability = { itemVisiblePercentThreshold: 20 };
/** The quote jump's veil, ms: quicker than the kit's enter and exit, so a jump reads as a blink. */
const VEIL = { out: 70, in: 120 };

const AnimatedPath = Animated.createAnimatedComponent(Path);
const RING = 1;
/** How far inside the island's edge the ring runs, so white shows on both sides of it and the drop shadow
 * under the island never makes its bottom look thinner (feedback #95). */
const RING_INSET = 1;
/** Room around the outline's canvas, so pixel rounding never trims the ring. */
const RING_ROOM = 2;
/** The outline's opacity: while scrolling, at rest (it fades there after a scroll), and always under Reduce Motion. */
const OUTLINE = { on: 0.7, rest: 0.4, still: 0.5 };

/**
 * Reading progress traced around the reply island's outline: a soft blue hairline (a hint, not an outline) that starts at the top centre
 * and runs clockwise as you read (no track: the island's edge is the track). It's clear while you
 * scroll and fades to faint when you stop (`strength`), so near the end of a long thread it doesn't
 * read as a heavy ring. The dash offset is an animated prop on the UI thread, continuous with the scroll
 * position. Decorative: the pill says the same in words.
 */
function ReadingOutline({ progress, strength }: { progress: SharedValue<number>; strength: SharedValue<number> }) {
  const t = useTheme();
  const sty = useStyles();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { d, length } = pillPath(size.w - 2 * RING_INSET, size.h - 2 * RING_INSET, RING);
  const dash = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.get()) }));
  const fade = useAnimatedStyle(() => ({ opacity: strength.get() }));
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, fade]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {length > 0 && (
        // The canvas reaches RING_ROOM past the bar on every side: a canvas exactly the bar's size lost its
        // bottom pixel row to rounding on Android, which cut off the ring's bottom edge (feedback #95).
        // No viewBox: with one, Android rounds width and height differently and "meet" scaling shrinks the
        // ring to fit, leaving gaps at the sides of the island. The path is moved over instead, 1:1.
        <Svg width={size.w + 2 * RING_ROOM} height={size.h + 2 * RING_ROOM} style={sty.ringCanvas}>
          <AnimatedPath
            transform={`translate(${RING_ROOM + RING_INSET} ${RING_ROOM + RING_INSET})`}
            d={d}
            stroke={t.colors.link}
            strokeWidth={RING}
            fill="none"
            strokeDasharray={[length, length]}
            animatedProps={dash}
          />
        </Svg>
      )}
    </Animated.View>
  );
}

function PostsSkeleton() {
  const t = useTheme();
  return (
    <View style={{ padding: t.space.l, gap: t.space.m }}>
      <Skeleton width="40%" height={14} />
      <Skeleton width="90%" height={26} />
      <Skeleton width="60%" height={14} />
      <Skeleton height={180} radius={t.radius.post} style={{ marginTop: t.space.l }} />
      <Skeleton height={140} radius={t.radius.post} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.bg },
  flex: { flex: 1 },
  head: { gap: t.space.s, paddingBottom: t.space.s },
  crumbs: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, flexWrap: 'wrap' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  divider: { flexDirection: 'row', alignItems: 'center', gap: t.space.s, paddingVertical: t.space.xs },
  hair: { flex: 1, height: 1, backgroundColor: t.colors.actionText, opacity: 0.6 },
  hairMuted: { flex: 1, height: 1, backgroundColor: t.colors.lineStrong },
  gap: { gap: t.space.s, paddingVertical: t.space.xs },
  gapLabel: { flexDirection: 'row', alignItems: 'center', gap: t.space.s },
  gapButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: t.space.s,
    flexWrap: 'wrap',
  },
  newPill: { position: 'absolute', alignSelf: 'center' },
  ringCanvas: { position: 'absolute', left: -RING_ROOM, top: -RING_ROOM },
  after: { gap: t.space.m },
  similar: { gap: t.space.s, marginTop: t.space.l },
  newPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.xs,
    minHeight: t.size.touchMin,
    paddingHorizontal: t.space.l,
    borderRadius: 999,
    backgroundColor: t.colors.navy,
    ...t.elevation.floating,
  },
  seek: {
    position: 'absolute',
    top: t.space.s,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    paddingHorizontal: t.space.l,
    paddingVertical: t.space.s,
    borderRadius: 999,
    backgroundColor: t.colors.surfaceRaised,
    ...t.elevation.floating,
  },
  replyBar: {
    position: 'absolute',
    left: t.space.l,
    right: t.space.l,
    flexDirection: 'row',
    gap: t.space.s,
    padding: t.space.xs,
    borderRadius: 999,
    backgroundColor: t.colors.surfaceRaised,
    ...t.elevation.floating,
  },
  replyField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.space.s,
    backgroundColor: t.colors.fill,
    borderRadius: 999,
    paddingHorizontal: t.space.l,
    minHeight: t.size.buttonHeight,
  },
  jump: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: t.size.touchMin,
    backgroundColor: t.colors.fill,
    borderRadius: 999,
    paddingHorizontal: t.space.l,
    minHeight: t.size.buttonHeight,
  },
  jumpPressed: { opacity: 0.85 },
  draftDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: t.colors.link },
}));
