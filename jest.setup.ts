// Mirrors the `--max-warnings=0` policy from ESLint: a runtime warning or error logged during a
// test (e.g. React's "not wrapped in act(...)") usually signals a real bug in the component or the
// test, so it fails the test instead of scrolling past in CI output.
//
// console.error / console.warn are replaced for the whole run, not spied per test, and they record
// rather than throw:
// - A throw only fails the test when it propagates, and a warning raised inside React's scheduler
//   or a TanStack Query notification is swallowed there instead — the log never fails anything,
//   and the update that triggered it is lost. Recorded logs are checked in afterEach, so the test
//   that caused them fails with the message.
// - A log that lands after a test has ended (a query settling, an animation finishing) used to be
//   printed only: the per-test spies were already restored. Now it's kept too and fails the file in
//   afterAll.
// Rendered trees are unmounted at the end of every test, before the check, so nothing a finished
// test left in flight can update a mounted component later. `cleanupAsync` comes from `/pure`: the
// main entry registers the library's own auto-cleanup, which first yields a macrotask — time enough
// for a query that finished loading to update the screen outside act() — and, imported here, would
// run ahead of this hook. It's awaited: unmounting goes through act(), and a later act() started
// before it finished would overlap it.
//
// Animations jump straight to their end. Under Jest, requestAnimationFrame is a setTimeout(0) loop,
// so a real 250ms slide (the overlay BottomSheet's) keeps updating after the interaction that
// started it — its completion, which unmounts a closed sheet, landing outside act() or after the
// test has moved on. Tests check where things end up, not how they move.

// Storage is not set up here. Until task 115 this file installed one in-memory set on a module
// global, which gave a whole test file one shared store; now a test that needs storage builds its
// own — `withRepositories()` in `__tests__/fixtures/renderWithRepositories.tsx` — and one that
// doesn't cannot reach any.

import { cleanupAsync } from '@testing-library/react-native/pure';
import { Animated } from 'react-native';

type ConsoleMethod = 'error' | 'warn';
type Logged = { method: ConsoleMethod; message: string };

const format = (args: unknown[]) =>
  args.map((arg) => (arg instanceof Error ? arg.stack : String(arg))).join(' ');

function instantAnimation(
  value: Animated.Value | Animated.ValueXY,
  config: { toValue: unknown },
): Animated.CompositeAnimation {
  return {
    start: (callback) => {
      (value as Animated.Value).setValue(config.toValue as number);
      callback?.({ finished: true });
    },
    stop: () => undefined,
    reset: () => undefined,
  };
}

// Typed read-only, but plain writable properties at runtime.
Object.assign(Animated, { timing: instantAnimation, spring: instantAnimation });

// expo-audio has no JavaScript fallback for its native player, and the rest timer's signal
// (state/restSignal.ts, GT-86) is loaded by the tab bar. A player that plays nothing stands in for
// every test; a test about the signal itself asserts on these mocks.
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
  })),
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
}));

// expo-notifications has no native side in jest, and the rest's signal (state/restSignal.ts, GT-203)
// is kept by the tab bar. Notifications allowed and nothing delivered stand in for every test; a
// test about the signal itself asserts on these mocks.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 5 },
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  cancelScheduledNotificationAsync: jest.fn(() => Promise.resolve()),
  dismissNotificationAsync: jest.fn(() => Promise.resolve()),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted', granted: true })),
  scheduleNotificationAsync: jest.fn(() => Promise.resolve('rest-over')),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  setNotificationHandler: jest.fn(),
}));

// expo-widgets talks to ActivityKit through a native module jest doesn't have; the interval timer's
// Live Activity (GT-99) is started from the tab bar's overlay. An activity that does nothing stands
// in for every test; state/intervalLiveActivity's own test mocks it in more detail.
jest.mock('expo-widgets', () => ({
  createLiveActivity: () => ({
    start: jest.fn(() => ({
      getId: () => 'activity',
      update: jest.fn(() => Promise.resolve()),
      end: jest.fn(() => Promise.resolve()),
    })),
    getInstances: () => [],
  }),
  addUserInteractionListener: jest.fn(() => ({ remove: jest.fn() })),
}));

let inTest = false;
let duringTest: Logged[] = [];
const afterTests: Logged[] = [];

for (const method of ['error', 'warn'] as const) {
  console[method] = (...args: unknown[]) => {
    const logged = { method, message: format(args) };
    (inTest ? duringTest : afterTests).push(logged);
  };
}

function describeLogs(logs: readonly Logged[]): string {
  return logs.map(({ method, message }) => `console.${method}: ${message}`).join('\n\n');
}

beforeEach(() => {
  inTest = true;
  duringTest = [];
});

afterEach(async () => {
  await cleanupAsync();
  jest.restoreAllMocks();
  inTest = false;
  const logs = duringTest;
  duringTest = [];
  if (logs.length > 0) {
    throw new Error(`console was called during the test:\n${describeLogs(logs)}`);
  }
});

afterAll(() => {
  if (afterTests.length > 0) {
    throw new Error(`console was called after a test had ended:\n${describeLogs(afterTests)}`);
  }
});

// expo-store-review asks StoreKit through a native module jest doesn't have; Today asks for a rating
// when the Finish popup of a completed week closes (GT-245). No store to rate in stands in for every
// test, so nothing is counted; usecases/storeReview's own test covers when it is time.
jest.mock('expo-store-review', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  requestReview: jest.fn(() => Promise.resolve()),
  storeUrl: jest.fn(() => null),
  hasAction: jest.fn(() => Promise.resolve(false)),
}));
