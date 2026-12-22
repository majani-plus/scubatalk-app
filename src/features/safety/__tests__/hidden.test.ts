import { act, renderHook } from '@testing-library/react-native';
import { hidePost, unhidePost, useContentFilters } from '../filters';

// Post 9 is hidden for everyone (after a report); members can't undo that one.
jest.mock('@/features/states/killSwitch', () => ({ useAppStatus: () => ({ data: { hiddenPosts: [9] } }) }));

test('your own hide can be undone; a hide for everyone cannot', async () => {
  const { result } = await renderHook(() => useContentFilters());
  expect(result.current.isHidden(5)).toBe(false);

  await act(() => hidePost(5));
  expect(result.current.isHidden(5)).toBe(true);
  expect(result.current.hiddenByYou(5)).toBe(true);

  expect(result.current.isHidden(9)).toBe(true);
  expect(result.current.hiddenByYou(9)).toBe(false);

  await act(() => unhidePost(5));
  expect(result.current.isHidden(5)).toBe(false);
  expect(result.current.hiddenByYou(5)).toBe(false);
  // Undoing a hide that was never yours changes nothing.
  await act(() => unhidePost(9));
  expect(result.current.isHidden(9)).toBe(true);
});
