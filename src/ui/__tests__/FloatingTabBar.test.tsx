import { fireEvent, render, screen } from '@testing-library/react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { FloatingTabBar } from '../FloatingTabBar';

jest.mock('react-native-reanimated', () => jest.requireActual('../../../test/reanimated-mock'));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-keyboard-controller', () => ({ useKeyboardState: () => false }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));

const names = ['Feed', 'Forums', 'Search', 'Alerts', 'Me'];

function props(index: number) {
  const routes = names.map((n) => ({ key: n, name: `(${n.toLowerCase()})` }));
  const descriptors = Object.fromEntries(
    names.map((n) => [
      n,
      {
        options: {
          title: n,
          tabBarBadge: n === 'Alerts' ? 3 : undefined,
          tabBarAccessibilityLabel: n === 'Alerts' ? 'Alerts, 3 unread' : undefined,
        },
        route: routes.find((r) => r.key === n),
      },
    ]),
  );
  const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
  const navigateToTab = jest.fn();
  return {
    p: {
      state: { index, routes },
      descriptors,
      emitter,
      navigateToTab,
      insets: { top: 0, bottom: 0, left: 0, right: 0 },
    } as unknown as BottomTabBarProps,
    emitter,
    navigateToTab,
  };
}

test('tabs: roles, selection, badge label, press behaviour', async () => {
  const { p, emitter, navigateToTab } = props(1);
  await render(<FloatingTabBar {...p} />);
  const tabs = screen.getAllByRole('tab');
  expect(tabs).toHaveLength(5);
  expect(tabs[1].props.accessibilityState).toEqual({ selected: true });
  expect(screen.getByLabelText('Alerts, 3 unread')).toBeTruthy();

  // Focused tab: emits tabPress (its stack pops to root) but doesn't navigate.
  await fireEvent.press(tabs[1]);
  expect(emitter.emit).toHaveBeenCalledWith({ type: 'tabPress', target: 'Forums', canPreventDefault: true });
  expect(navigateToTab).not.toHaveBeenCalled();

  await fireEvent.press(tabs[3]);
  expect(navigateToTab).toHaveBeenCalledWith('Alerts');
});
