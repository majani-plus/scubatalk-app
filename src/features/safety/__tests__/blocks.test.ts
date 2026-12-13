import { reconcileBlocks } from '../filters';

test('blocks sync both ways with the complete site ignore list', () => {
  // 1 on both; 2 site-only (ignored on the web): adopted; 3 synced before but gone from the site
  // (unignored on the web): dropped; 4 never on the site (blocked as a guest, or its ignore failed): pushed.
  expect(reconcileBlocks([1, 3, 4], [1, 3], [1, 2])).toEqual({ local: [1, 4, 2], synced: [1, 2], push: [4] });
  expect(reconcileBlocks([], [], [])).toEqual({ local: [], synced: [], push: [] });
  // A first sync never drops anything.
  expect(reconcileBlocks([5], [], []).push).toEqual([5]);
});

test('an empty site list after an earlier sync changes nothing (likely a parse failure)', () => {
  expect(reconcileBlocks([1, 2, 5], [1, 2], [])).toEqual({ local: [1, 2, 5], synced: [1, 2], push: [] });
});
