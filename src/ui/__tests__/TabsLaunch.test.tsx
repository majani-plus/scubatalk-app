import { router, Stack } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

// Android tab bar, build 12: the app opened on Feed with Alerts selected. `index` was shared by all five
// tab groups, so a cold start on `/` resolved to the alphabetically first group, (alerts), with Feed's
// screen pushed in it. Runs the real (tabs) route files (real layouts, stub screens). Its own file:
// expo-router's testing library mocks Reanimated, which FloatingTabBar.test replaces with its own.
// No Node types in this project: the file system comes through Jest.
const { readdirSync } = jest.requireActual<{ readdirSync: (p: string, o: { recursive: true }) => string[] }>('fs');
const dir = `${process.cwd()}/src/app/(tabs)`;
const tabs = ['(feed)', '(forums)', '(search)', '(alerts)', '(me)'];

async function launch() {
  const routes = Object.fromEntries(
    readdirSync(dir, { recursive: true })
      .filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx')
      .map((f) => [
        `(tabs)/${f.replace(/\.tsx$/, '')}`,
        f.endsWith('_layout.tsx') ? jest.requireActual(`${dir}/${f}`) : () => null,
      ]),
  );
  return renderRouter(
    {
      _layout: {
        default: () => <Stack screenOptions={{ headerShown: false }} />,
        unstable_settings: { anchor: '(tabs)' },
      },
      '(tabs)/_layout': () => (
        <Tabs screenOptions={{ headerShown: false }}>
          {tabs.map((name) => (
            <Tabs.Screen key={name} name={name} options={{ title: name }} />
          ))}
        </Tabs>
      ),
      ...routes,
    },
    { initialUrl: '/' },
  );
}

const tab = (name: string) => screen.getByLabelText(new RegExp(`^\\(${name}\\), tab`));

test('cold start on / opens Feed with Feed selected', async () => {
  const r = await launch();
  expect(r.getSegments()).toEqual(['(tabs)', '(feed)']);
  // The tab bar (FloatingTabBar on Android) draws `state.index`.
  expect(tab('feed').props.accessibilityState).toMatchObject({ selected: true });
  expect(tab('alerts').props.accessibilityState).toMatchObject({ selected: false });
});

test('shared routes open in the current tab', async () => {
  const r = await launch();
  await act(() => router.push({ pathname: '/member/[id]', params: { id: 1 } }));
  expect(r.getSegments().slice(0, 2)).toEqual(['(tabs)', '(feed)']);
  await fireEvent.press(tab('search'));
  await act(() => router.push({ pathname: '/forum/[id]', params: { id: 2 } }));
  expect(r.getSegments()).toEqual(['(tabs)', '(search)', 'forum', '[id]']);
  await fireEvent.press(tab('alerts'));
  await act(() => router.push('/messages'));
  expect(r.getSegments()).toEqual(['(tabs)', '(alerts)', 'messages']);
});
