import { fireEvent, render, screen } from '@testing-library/react-native';
import { SegmentedTabs } from '../Inputs';

jest.mock('react-native-reanimated', () => jest.requireActual('../../../test/reanimated-mock'));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));

const options = [
  { value: 'system', label: 'Automatic' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

test('tabs keep full labels, report selection and scroll only when they overflow', async () => {
  const onChange = jest.fn();
  await render(<SegmentedTabs options={options} value="system" onChange={onChange} />);
  const tabs = screen.getAllByRole('tab');
  expect(tabs).toHaveLength(3);
  expect(screen.getByText('Automatic')).toBeTruthy();
  expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
  await fireEvent.press(tabs[2]);
  expect(onChange).toHaveBeenCalledWith('dark');

  // Content-sized segments: they share spare room and never shrink below their label.
  expect(tabs[1]).toHaveStyle({ flexGrow: 1, flexShrink: 0, flexBasis: 'auto' });

  // Scrolls only once the labels are wider than the control.
  const scroller = () => screen.getByTestId('segmented-tabs');
  expect(scroller().props.scrollEnabled).toBe(false);
  await fireEvent(scroller(), 'layout', { nativeEvent: { layout: { width: 300, height: 40, x: 0, y: 0 } } });
  await fireEvent(scroller(), 'contentSizeChange', 280, 40);
  expect(scroller().props.scrollEnabled).toBe(false);
  await fireEvent(scroller(), 'contentSizeChange', 420, 40);
  expect(scroller().props.scrollEnabled).toBe(true);
});
