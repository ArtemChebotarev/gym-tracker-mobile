import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import TodayScreen from '@app/(tabs)/index';
import { mesocycleDetailHref } from '@components/historyRoutes';
import { STOP_MESOCYCLE_PHRASE } from '@components/StopMesocycleSheetLogic';
import {
  SKIP_WORKOUT_WARNING,
  type WorkoutMenuItem,
} from '@components/WorkoutHeaderMenuLogic';

import {
  seedFixtureDay,
  seedWorkoutFixture,
  WORKOUT_FIXTURE_IDS,
} from '../fixtures/workoutFixture';
import { useRestTimerStore } from '@state/restTimerStore';

import { renderWithRepositories, withRepositories } from '../fixtures/renderWithRepositories';
// Aliased with a `mock` prefix so the hoisted `jest.mock` factory below may refer to it.
import { tabNavigation as mockTabNavigation } from '../fixtures/tabNavigation';

// The header menu (096) on the Today tab, over the fixture sessions. Its own file, apart from
// TodayRoute.test.tsx: skipping and adding change the shared fixture sessions for good, and a
// separate file gets a fresh store. Mocked expo-router, for the reason TodayRoute.test.tsx gives.
//
// The menu is a native one since 117: its items are always mounted (iOS opens the plate itself,
// which nothing here can drive), so a test picks one straight off by its `action-menu-<key>`
// testID rather than opening a sheet first.
let mockParams: Record<string, string | undefined> = {};
const mockNavigate = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    navigate: mockNavigate,
    push: mockPush,
    setParams: (params: { sessionId?: string }) => {
      mockParams = { ...mockParams, ...params };
    },
    // How the picked day is dropped (`unpinDay`): replacing `/` leaves the tab with nothing picked.
    replace: (href: string) => {
      if (href === '/') {
        mockParams = {};
      }
    },
  }),
  useLocalSearchParams: () => mockParams,
  // Called rather than passed: the factory runs while this file's imports are still being
  // evaluated, so the fixture has to be dereferenced at render time, not now.
  useNavigation: () => mockTabNavigation(),
}));

// expo-crypto's native module isn't available under Jest; added exercises and generated sessions
// each need an id of their own.
jest.mock('expo-crypto', () => {
  let counter = 0;
  return { randomUUID: () => `generated-id-${(counter += 1)}` };
});

const TEST_SAFE_AREA_METRICS: Metrics = {
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
  frame: { x: 0, y: 0, width: 402, height: 874 },
};

let alertSpy: jest.SpyInstance;

const repositories = withRepositories();
beforeEach(async () => {
  await seedWorkoutFixture(repositories());
  mockParams = {};
  mockNavigate.mockClear();
  mockPush.mockClear();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});

afterEach(() => {
  alertSpy.mockRestore();
  act(() => useRestTimerStore.getState().clear());
});

/** A rest of the live session, as after a Log: running, or run out into `Rest is over`. */
function startRest({ ranOut }: { ranOut: boolean }) {
  act(() => {
    const rest = useRestTimerStore.getState();
    rest.start({
      sessionExerciseId: 'bench',
      next: { kind: 'set', name: 'Bench Press', setNumber: 2 },
      durationSec: 120,
    });
    if (ranOut) {
      rest.finish();
    }
  });
}

function expectNoRest() {
  const { timer, finished } = useRestTimerStore.getState();
  expect(timer).toBeNull();
  expect(finished).toBeNull();
}

function renderToday() {
  return renderWithRepositories(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <TodayScreen />
    </SafeAreaProvider>,
  );
}

/** The header menu's item for an action of `workoutMenuItems`, or null when it isn't offered. */
function menuItem(item: WorkoutMenuItem) {
  return screen.queryByTestId(`action-menu-${item}`);
}

/** Picks one — a native menu button, so a native press rather than `fireEvent.press`. */
function pickMenuItem(item: WorkoutMenuItem) {
  const button = menuItem(item);
  if (button === null) {
    throw new Error(`The header menu has no "${item}"`);
  }
  fireEvent(button, 'buttonPress');
}

/** Presses the named button of the most recent Alert.alert call. */
function pressAlertButton(text: string) {
  const buttons = alertSpy.mock.calls.at(-1)?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((candidate) => candidate.text === text);
  if (!button) {
    throw new Error(`No "${text}" button in the last alert`);
  }
  act(() => button.onPress?.());
}

const liveCard = (exerciseId: string) =>
  screen.getByTestId(`exercise-card-${WORKOUT_FIXTURE_IDS.live}-${exerciseId}`);

describe('Today tab — header menu', () => {
  test('a read-only session keeps only the mesocycle actions', async () => {
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.completed };
    renderToday();
    await screen.findByText('Week 1 Day 1');

    expect(menuItem('renameMesocycle')).toBeTruthy();
    expect(menuItem('mesocycleHistory')).toBeTruthy();
    expect(menuItem('stopMesocycle')).toBeTruthy();
    expect(menuItem('addExercise')).toBeNull();
    expect(menuItem('skipWorkout')).toBeNull();
  });

  test("Mesocycle history opens the shown session's mesocycle", async () => {
    renderToday();
    await screen.findByText('Week 2 Day 1');

    pickMenuItem('mesocycleHistory');

    expect(mockPush).toHaveBeenCalledWith(mesocycleDetailHref(WORKOUT_FIXTURE_IDS.mesocycle));
  });

  test('DoD: Rename mesocycle opens prefilled, saves the new name and re-reads the header (087)', async () => {
    renderToday();
    await screen.findByText('Week 2 Day 1');

    pickMenuItem('renameMesocycle');

    // Prefilled with the current name — renaming is an edit of what is there.
    const field = await screen.findByLabelText('Cycle name');
    expect(field.props.value).toBe('Upper/Lower');
    // Empty is not a name, and Save says so before the domain has to.
    fireEvent.changeText(field, '   ');
    expect(
      screen.getByRole('button', { name: 'Save' }).props.accessibilityState?.disabled,
    ).toBe(true);

    fireEvent.changeText(field, '  Autumn block  ');
    fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    await waitFor(async () => {
      expect(
        (await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle))?.name,
      ).toBe('Autumn block');
    });
    // The header subtitle carries the mesocycle name, so the screen re-reads it.
    expect(await screen.findByText(/Autumn block/)).toBeTruthy();
  });

  test('DoD: Stop mesocycle waits for the phrase, then abandons the block (052)', async () => {
    renderToday();
    await screen.findByText('Week 2 Day 1');

    pickMenuItem('stopMesocycle');

    // The sheet's own button — it stays inert until the phrase has been typed into it.
    const confirm = await screen.findByRole('button', { name: 'Stop cycle' });
    expect(confirm.props.accessibilityState?.disabled).toBe(true);
    fireEvent.press(confirm);
    expect(
      (await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle))?.status,
    ).toBe('active');

    fireEvent.changeText(
      screen.getByLabelText(`Type ${STOP_MESOCYCLE_PHRASE} to confirm`),
      STOP_MESOCYCLE_PHRASE,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Stop cycle' }));

    await waitFor(async () => {
      expect(await repositories().mesocycleRepo.getActive()).toBeNull();
    });
    const mesocycle = await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle);
    expect(mesocycle?.status).toBe('abandoned');
    // The live session had two sets logged, so it is completed rather than skipped, and they stay.
    const live = await repositories().workoutStore.repos.sessionRepo.getById(
      WORKOUT_FIXTURE_IDS.live,
    );
    expect(live?.status).toBe('completed');
    await expect(
      repositories().workoutStore.repos.setLogRepo.listBySessionId(WORKOUT_FIXTURE_IDS.live),
    ).resolves.toHaveLength(2);
    // With no active mesocycle left, the tab invites planning the next one.
    expect(await screen.findByText('Start your next training cycle')).toBeTruthy();
  });

  // GT-193: a picked day — here the live session, as after Skip workout or a day from the grid —
  // was left on screen in history mode after Stop, with nothing to act on.
  test('DoD: Stop on a picked day lets the day go, and the tab invites the next block', async () => {
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.live };
    renderToday();
    await screen.findByText('Week 2 Day 1');

    pickMenuItem('stopMesocycle');
    fireEvent.changeText(
      await screen.findByLabelText(`Type ${STOP_MESOCYCLE_PHRASE} to confirm`),
      STOP_MESOCYCLE_PHRASE,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Stop cycle' }));

    expect(await screen.findByText('Start your next training cycle')).toBeTruthy();
    expect(mockParams).toEqual({});
  });

  // GT-261: the rest and `Rest is over` belonged to a session that is no longer live; they stayed
  // over the empty tab, and the notification stayed scheduled (RestSignalDriver follows the store).
  test.each([
    ['running', false],
    ['run out', true],
  ])('DoD: Stop takes a %s rest of the session with it', async (_label, ranOut) => {
    renderToday();
    await screen.findByText('Week 2 Day 1');
    startRest({ ranOut });

    pickMenuItem('stopMesocycle');
    fireEvent.changeText(
      await screen.findByLabelText(`Type ${STOP_MESOCYCLE_PHRASE} to confirm`),
      STOP_MESOCYCLE_PHRASE,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Stop cycle' }));

    expect(await screen.findByText('Start your next training cycle')).toBeTruthy();
    expectNoRest();
  });

  // Stop used to be the only thing a closed block took off this menu (052). Since 128 the whole
  // header goes with it: a day of a block that has ended opens in history mode, which carries
  // neither the `⋯` nor the grid button — that block's actions and its grid live on its own detail
  // screen, which is where the day was opened from (08.9).
  test('DoD: a day of a block that is no longer active has no header menu at all', async () => {
    const mesocycle = await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle);
    await repositories().mesocycleRepo.update({ ...mesocycle!, status: 'abandoned' });
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.completed };
    renderToday();
    await screen.findByText('Week 1 Day 1');

    expect(screen.queryByTestId('action-menu')).toBeNull();
    expect(menuItem('stopMesocycle')).toBeNull();
    expect(menuItem('mesocycleHistory')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Cycle overview' })).toBeNull();
    // The session itself is still all there — that is what history is for.
    expect(screen.getByText('Week 1 Day 1')).toBeTruthy();
  });

  // GT-179: one exercise at a time, the way Replace picks — a tap checks a row, Add exercise adds it.
  test('Add exercise adds the picked exercise to the end of the session', async () => {
    renderToday();
    await screen.findByText('Week 2 Day 1');

    pickMenuItem('addExercise');
    expect(await screen.findByText('Squat')).toBeTruthy();
    const addButton = screen.getByRole('button', { name: 'Add exercise' });
    expect(addButton.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(screen.getByRole('checkbox', { name: 'Select Squat' }));
    fireEvent.press(screen.getByRole('button', { name: 'Add exercise' }));

    await waitFor(async () => {
      const exercises = await repositories().workoutStore.repos.sessionExerciseRepo.listBySessionId(
        WORKOUT_FIXTURE_IDS.live,
      );
      expect(exercises.map((exercise) => exercise.exerciseId)).toEqual([
        'bench-press-barbell',
        'barbell-row-barbell',
        'squat-barbell',
      ]);
    });
    const exercises = await repositories().workoutStore.repos.sessionExerciseRepo.listBySessionId(
      WORKOUT_FIXTURE_IDS.live,
    );
    const added = exercises.at(-1);
    expect(await screen.findByTestId(`exercise-card-${added?.id}`)).toBeTruthy();
    expect(added?.setTargets).toHaveLength(2);
  });

  test('DoD: Skip workout with sets logged warns, skips what is unfinished, and completes the session', async () => {
    renderToday();
    await screen.findByText('Week 2 Day 1');
    // Bench done (its last set logged here); the row left untouched.
    fireEvent.press(
      within(liveCard('bench-press-barbell')).getByRole('checkbox', { name: 'Log set 3' }),
    );
    await within(liveCard('bench-press-barbell')).findByRole('checkbox', {
      name: 'Set 3 logged',
    });

    startRest({ ranOut: true });

    pickMenuItem('skipWorkout');
    expect(alertSpy).toHaveBeenCalledWith('Skip workout?', SKIP_WORKOUT_WARNING, expect.any(Array));
    pressAlertButton('Skip');

    // Logged sets make it a completed session — still this one, now read-only.
    expect(await screen.findByTestId('workout-completed-check')).toBeTruthy();
    // Its `Rest is over` goes with it (GT-261).
    expectNoRest();
    expect(screen.getByText('Week 2 Day 1')).toBeTruthy();
    const exercises = await repositories().workoutStore.repos.sessionExerciseRepo.listBySessionId(
      WORKOUT_FIXTURE_IDS.live,
    );
    expect(exercises.map((exercise) => [exercise.exerciseId, exercise.status])).toEqual([
      ['bench-press-barbell', 'completed'],
      ['barbell-row-barbell', 'skipped'],
    ]);
    await expect(
      repositories().workoutStore.repos.setLogRepo.listBySessionId(WORKOUT_FIXTURE_IDS.live),
    ).resolves.toHaveLength(3);
  });

  test('Skip workout, once confirmed, skips the session and leaves it read-only', async () => {
    await seedFixtureDay(repositories(), { id: 'ready-w1d2', weekNumber: 1, dayNumber: 2 });
    mockParams = { sessionId: 'ready-w1d2' };
    renderToday();
    await screen.findByText('Week 1 Day 2');

    pickMenuItem('skipWorkout');
    pressAlertButton('Skip');

    // The Finish popup comes after Skip workout too (GT-220): nothing was logged, so the day reads
    // skipped and so does its exercise. Its button closes it.
    expect(await screen.findByText('Day 2 skipped')).toBeTruthy();
    expect(within(screen.getByTestId('finish-rows')).getByText('Skipped')).toBeTruthy();
    fireEvent.press(screen.getAllByRole('button', { name: 'Next workout' })[0]!);
    expect(screen.queryByText('Day 2 skipped')).toBeNull();

    // Still this session, now read-only: its one exercise skipped with nothing logged — the
    // `Skipped` note in place of the rows, no Log boxes.
    expect(await screen.findByText('Skipped')).toBeTruthy();
    expect(screen.getByText('Week 1 Day 2')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Log set 1' })).toBeNull();
    const session = await repositories().workoutStore.repos.sessionRepo.getById('ready-w1d2');
    expect(session?.status).toBe('skipped');
    // Next week's Day 2 is generated, as after Finish.
    const week2 = await repositories().workoutStore.repos.sessionRepo.listByMesoIdAndWeekNumber(
      WORKOUT_FIXTURE_IDS.mesocycle,
      2,
    );
    expect(week2.map((next) => next.dayNumber).sort()).toEqual([1, 2]);
  });

  test('no Skip workout once every exercise is done — Finish takes its place', async () => {
    await seedFixtureDay(repositories(), { id: 'ready-w1d3', weekNumber: 1, dayNumber: 3 });
    // Logging a set anywhere needs no other session in progress (045) — the fixture's Week 2
    // Day 1 is, so it is closed first.
    const { repos } = repositories().workoutStore;
    await repos.sessionRepo.update({
      ...(await repos.sessionRepo.getById(WORKOUT_FIXTURE_IDS.live))!,
      status: 'completed',
    });
    mockParams = { sessionId: 'ready-w1d3' };
    renderToday();
    await screen.findByText('Week 1 Day 3');

    fireEvent.press(screen.getByRole('checkbox', { name: 'Log set 1' }));
    // Not `findByRole('Finish workout')`: the locked Finish (GT-48) is on screen before the log
    // lands, so it resolved at once and the menu was checked a render early (GT-161). Once Finish
    // is enabled the log has reached the model, and the menu is drawn from that same model.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Finish workout' }).props.accessibilityState.disabled,
      ).toBe(false),
    );

    expect(menuItem('skipWorkout')).toBeNull();
    expect(menuItem('addExercise')).toBeTruthy();
  });
});

// Finishing a block leaves the screen on the workout it was on, and `Plan a new cycle` with
// `Copy current meso` take `Finish mesocycle`'s place there (Artem, 24.09.2026; GT-279). The screen used to be sent away to an
// empty state, which is a poor place to decide what comes next from — and no place at all for the
// block-level actions meant to join that button.
describe('Today tab — Finish mesocycle, then plan the next one', () => {
  /** Every session of the fixture block final, so the shown one offers to close the block. */
  async function finishEveryWorkout() {
    const { repos } = repositories().workoutStore;
    for (const id of [WORKOUT_FIXTURE_IDS.completed, WORKOUT_FIXTURE_IDS.live]) {
      const session = await repos.sessionRepo.getById(id);
      await repos.sessionRepo.update({ ...session!, status: 'completed' });
    }
  }

  test('the screen stays on the workout, and the button becomes Copy current meso', async () => {
    await finishEveryWorkout();
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.live };
    renderToday();
    await screen.findByText('Week 2 Day 1');

    fireEvent.press(await screen.findByRole('button', { name: 'Finish cycle' }));
    pressAlertButton('Finish');

    expect(await screen.findByRole('button', { name: 'Copy current cycle' })).toBeTruthy();
    // Still the same workout — nothing navigated, and the pin was not released.
    expect(screen.getByText('Week 2 Day 1')).toBeTruthy();
    expect(mockParams.sessionId).toBe(WORKOUT_FIXTURE_IDS.live);
  });

  test('Copy current meso opens Flow C on the block that just ended', async () => {
    await finishEveryWorkout();
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.live };
    renderToday();
    await screen.findByText('Week 2 Day 1');
    fireEvent.press(await screen.findByRole('button', { name: 'Finish cycle' }));
    pressAlertButton('Finish');

    fireEvent.press(await screen.findByRole('button', { name: 'Copy current cycle' }));

    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/meso-editor/copy',
      params: { sourceMesoId: WORKOUT_FIXTURE_IDS.mesocycle },
    });
  });
  // GT-279: the other way on from a finished block — the same sheet `+` on Cycles raises.
  test('Plan a new cycle raises the creation-method sheet', async () => {
    await finishEveryWorkout();
    mockParams = { sessionId: WORKOUT_FIXTURE_IDS.live };
    renderToday();
    await screen.findByText('Week 2 Day 1');
    fireEvent.press(await screen.findByRole('button', { name: 'Finish cycle' }));
    pressAlertButton('Finish');

    fireEvent.press(await screen.findByRole('button', { name: 'Plan a new cycle' }));

    expect(await screen.findByText('How do you want to start?')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
