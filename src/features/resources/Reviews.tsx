import { View } from 'react-native';
import type { Resource, ResourceReview } from 'scubatalk-client';
import { ago } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';
import { Avatar, Card, Icon, SectionHeader, Text } from '@/ui';
import { sr } from './strings';

/** Five stars, filled to the rounded rating. Decorative: callers say the rating in their label. */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const st = useStyles();
  const full = Math.round(rating);
  return (
    <View style={st.stars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={size} filled={n <= full} color={n <= full ? 'action' : 'iconMuted'} />
      ))}
    </View>
  );
}

/**
 * Rating summary and the latest reviews from the resource page. Rendered as direct children of the screen's
 * scroll content, so `onTargetLayout` gets the highlighted review's offset to scroll to.
 */
export function ResourceReviews({
  r,
  highlight,
  onTargetLayout,
}: {
  r: Resource;
  /** Review id opened from a link or alert. */
  highlight?: number;
  onTargetLayout: (y: number) => void;
}) {
  const st = useStyles();
  const rated = !!r.rating && !!r.ratingCount;
  if (!rated && !r.reviews.length) return null;
  const more = (r.reviewCount ?? 0) - r.reviews.length;
  return (
    <>
      <SectionHeader title={sr.reviews.title} />
      {rated && (
        <View
          style={st.summary}
          accessible
          accessibilityLabel={`${sr.rating(r.rating!)}, ${sr.ratings(r.ratingCount!)}`}
        >
          <Text variant="title1" weight="800" tabular>
            {r.rating!.toFixed(1)}
          </Text>
          <View style={st.summaryText}>
            <Stars rating={r.rating!} size={18} />
            <Text variant="footnote" color="ink2">
              {sr.ratings(r.ratingCount!)}
            </Text>
          </View>
        </View>
      )}
      {r.reviews.map((x) => (
        <ReviewCard
          key={x.id}
          review={x}
          highlighted={x.id === highlight}
          onLayout={x.id === highlight ? onTargetLayout : undefined}
        />
      ))}
      {!r.reviews.length && (
        <Text variant="footnote" color="ink2">
          {sr.reviews.none}
        </Text>
      )}
      {more > 0 && (
        <Text variant="footnote" color="ink2">
          {sr.reviews.latest(r.reviews.length, r.reviewCount!)}
        </Text>
      )}
    </>
  );
}

function ReviewCard({
  review: x,
  highlighted,
  onLayout,
}: {
  review: ResourceReview;
  highlighted: boolean;
  onLayout?: (y: number) => void;
}) {
  const t = useTheme();
  const st = useStyles();
  const name = x.author?.name ?? sr.reviews.member;
  const meta = [ago(x.date), x.version && sr.reviews.version(x.version)].filter(Boolean).join(' · ');
  return (
    <Card
      style={[st.card, highlighted && { borderColor: t.colors.harbour }]}
      onLayout={onLayout && ((e) => onLayout(e.nativeEvent.layout.y))}
      accessible
      accessibilityLabel={[sr.reviews.by(name), sr.reviews.stars(x.rating), meta, x.message].filter(Boolean).join(', ')}
    >
      <View style={st.head}>
        <Avatar name={name} url={x.author?.avatarUrl} size={t.size.iconTile} />
        <View style={st.flex}>
          <Text variant="subhead" weight="700">
            {name}
          </Text>
          <View style={st.metaRow}>
            <Stars rating={x.rating} />
            {!!meta && (
              <Text variant="footnote" color="ink3">
                {meta}
              </Text>
            )}
          </View>
        </View>
      </View>
      {!!x.message && <Text variant="body">{x.message}</Text>}
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, gap: t.space.xxs },
  stars: { flexDirection: 'row', gap: 2 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  summaryText: { gap: t.space.xxs },
  card: { gap: t.space.m, borderWidth: 1.5, borderColor: 'transparent' },
  head: { flexDirection: 'row', alignItems: 'center', gap: t.space.m },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: t.space.s },
}));
