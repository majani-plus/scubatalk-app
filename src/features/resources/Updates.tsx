import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { parseContent, type ResourceUpdate } from 'scubatalk-client';
import { PostContent } from '@/features/content/PostContent';
import { ago } from '@/lib/format';
import { errorMessage } from '@/sdk/query';
import { makeStyles } from '@/theme';
import { Button, Card, SectionHeader, Skeleton, Text } from '@/ui';
import { useResourceUpdates } from './queries';
import { sr } from './strings';

/** The resource's Updates tab, loaded when opened (one request, then "Older updates" on demand). */
export function ResourceUpdates({ id }: { id: number }) {
  const st = useStyles();
  const [open, setOpen] = useState(false);
  const q = useResourceUpdates(id, open);
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <View style={st.wrap}>
      <SectionHeader title={sr.updates.title} />
      {!open ? (
        <Button variant="tonal" small title={sr.updates.show} onPress={() => setOpen(true)} />
      ) : q.isPending ? (
        <View style={st.gap}>
          <Skeleton width="60%" height={18} />
          <Skeleton width="90%" />
        </View>
      ) : q.isError && !q.data ? (
        <>
          <Text variant="footnote" color="ink2">{`${sr.updates.loadError} ${errorMessage(q.error)}`}</Text>
          <Button variant="plain" small title={sr.post.retry} onPress={() => void q.refetch()} />
        </>
      ) : !items.length ? (
        <Text variant="subhead" color="ink3">
          {sr.updates.none}
        </Text>
      ) : (
        <>
          {items.map((u) => (
            <UpdateCard key={u.id} u={u} />
          ))}
          {q.hasNextPage && (
            <Button
              variant="plain"
              small
              title={sr.updates.more}
              loading={q.isFetchingNextPage}
              onPress={() => void q.fetchNextPage()}
            />
          )}
        </>
      )}
    </View>
  );
}

function UpdateCard({ u }: { u: ResourceUpdate }) {
  const st = useStyles();
  const blocks = useMemo(() => parseContent(u.html), [u.html]);
  return (
    <Card style={st.gap}>
      <Text variant="headline" accessibilityRole="header">
        {u.title}
      </Text>
      {!!u.date && (
        <Text variant="footnote" color="ink3">
          {ago(u.date)}
        </Text>
      )}
      <PostContent blocks={blocks} />
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  wrap: { gap: t.space.m },
  gap: { gap: t.space.s },
}));
