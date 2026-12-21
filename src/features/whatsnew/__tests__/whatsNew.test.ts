import { compareVersions, whatsNewDue } from '../whatsNew';

jest.mock('expo-application', () => ({ nativeApplicationVersion: '1.1.3' }));
jest.mock('@/services/storage', () => ({ storage: { getString: jest.fn(), getBoolean: jest.fn(), set: jest.fn() } }));
jest.mock('@/features/account/OnboardingScreen', () => ({ ONBOARDED: 'onboarding.done' }));

test('versions compare number by number', () => {
  expect(compareVersions('1.1.10', '1.1.9')).toBe(1);
  expect(compareVersions('1.1.3', '1.1.3')).toBe(0);
  expect(compareVersions('1.0.0', '1.1')).toBe(-1);
});

test('What’s New shows after an update, never on a fresh install', () => {
  const notes = '1.1.3';
  // Fresh install: nothing seen, never used.
  expect(whatsNewDue({ used: false, current: '1.1.3', notes })).toBe(false);
  // Updated from a version before What's New existed.
  expect(whatsNewDue({ used: true, current: '1.1.3', notes })).toBe(true);
  // Updated from a version that recorded what it saw.
  expect(whatsNewDue({ seen: '1.1.2', used: true, current: '1.1.3', notes })).toBe(true);
  // Already seen, or a later update with no new notes.
  expect(whatsNewDue({ seen: '1.1.3', used: true, current: '1.1.3', notes })).toBe(false);
  expect(whatsNewDue({ seen: '1.1.3', used: true, current: '1.1.4', notes })).toBe(false);
  // Notes written for a version the app isn't yet.
  expect(whatsNewDue({ seen: '1.1.2', used: true, current: '1.1.2', notes: '1.1.3' })).toBe(false);
});
