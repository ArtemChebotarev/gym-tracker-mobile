import { fireEvent, screen } from '@testing-library/react-native';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

import HistorySessionRoute from '@app/session/[id]';
import { exerciseDetailHref, exerciseHistoryHref } from '@components/historyRoutes';

import { seedWorkoutFixture, WORKOUT_FIXTURE_IDS } from '../fixtures/workoutFixture';
import { renderWithRepositories, withRepositories } from '../fixtures/renderWithRepositories';

// `session/[id]` (08.9, task 130): a day of a closed block, pushed over its detail screen. The
// fixture's block is closed here the way Stop leaves it — `abandoned` — so its week 1 day 1 opens in
// History. Mocked expo-router, for the reason TodayRoute.test.tsx gives.
let mockParams: Record<string, string | undefined> = {};
const mockBack = jest.fn();
const mockPush = jest.fn();

const mockSetOptions = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, push: mockPush }),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setOptions: mockSetOptions }),
  // Focus is mount here: the route is rendered on its own, never covered and uncovered.
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const TEST_SAFE_AREA_METRICS: Metrics = {
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
  frame: { x: 0, y: 0, width: 402, height: 874 },
};

const repositories = withRepositories();
beforeEach(async () => {
  await seedWorkoutFixture(repositories());
  const mesocycle = await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle);
  if (!mesocycle) {
    throw new Error('The fixture has no mesocycle.');
  }
  await repositories().mesocycleRepo.update({
    ...mesocycle,
    status: 'abandoned',
    completedAt: new Date().toISOString(),
  });
  mockParams = { id: WORKOUT_FIXTURE_IDS.completed };
  mockBack.mockClear();
  mockPush.mockClear();
  mockSetOptions.mockClear();
});

function renderRoute() {
  return renderWithRepositories(
    <SafeAreaProvider initialMetrics={TEST_SAFE_AREA_METRICS}>
      <HistorySessionRoute />
    </SafeAreaProvider>,
  );
}

describe('History session route', () => {
  test('DoD: opens the session the id names, in History mode', async () => {
    renderRoute();

    expect(await screen.findByText('Week 1 Day 1')).toBeTruthy();
    expect(screen.getByLabelText('Completed')).toBeTruthy();
    // History: no grid button, no header menu, no Next workout.
    expect(screen.queryByLabelText('Cycle overview')).toBeNull();
    expect(screen.queryByLabelText('Workout menu')).toBeNull();
    expect(screen.queryByText('Next workout')).toBeNull();
    expect(screen.queryByLabelText('Bench Press menu')).toBeNull();
  });

  test('DoD: Back returns to the detail screen it was pushed from', async () => {
    renderRoute();
    await screen.findByText('Week 1 Day 1');

    fireEvent.press(screen.getByRole('button', { name: 'Back' }));

    expect(mockBack).toHaveBeenCalled();
  });

  test("an exercise's history button opens its screen on History", async () => {
    renderRoute();
    await screen.findByText('Week 1 Day 1');

    fireEvent.press(screen.getByLabelText('Bench Press history'));

    expect(mockPush).toHaveBeenCalledWith(exerciseHistoryHref('bench-press-barbell'));
  });

  test("an exercise's name opens its screen on Overview", async () => {
    renderRoute();
    await screen.findByText('Week 1 Day 1');

    fireEvent.press(screen.getByLabelText('Bench Press details'));

    expect(mockPush).toHaveBeenCalledWith(exerciseDetailHref('bench-press-barbell'));
  });

  test('a missing session: the fallback leads back', async () => {
    mockParams = { id: 'missing' };
    renderRoute();

    expect(await screen.findByText('Workout not found')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(mockBack).toHaveBeenCalled();
  });

  test('a failed read says so and retries, instead of calling the workout missing', async () => {
    const read = jest
      .spyOn(repositories().sessionTreeRepo, 'getBySessionId')
      .mockRejectedValueOnce(new Error('storage down'));
    renderRoute();

    expect(await screen.findByText("Couldn't load this screen")).toBeTruthy();
    expect(screen.queryByText('Workout not found')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Week 1 Day 1')).toBeTruthy();
    read.mockRestore();
  });
});

// GT-279: a day of a *finished* block — not a stopped one — offers the ways to the next block, and
// whichever editor it opens leaves over this page quietly, as the copy does.
describe('History session route — a finished block', () => {
  beforeEach(async () => {
    const mesocycle = await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle);
    await repositories().mesocycleRepo.update({ ...mesocycle!, status: 'completed' });
  });

  test('Plan a new cycle raises the creation-method sheet, and a pick opens its editor', async () => {
    renderRoute();
    await screen.findByText('Week 1 Day 1');
    expect(screen.getByText('Cycle finished')).toBeTruthy();

    fireEvent.press(screen.getByRole('button', { name: 'Plan a new cycle' }));
    expect(await screen.findByText('How do you want to start?')).toBeTruthy();
    fireEvent.press(screen.getByText('From scratch'));
    fireEvent.press(screen.getByRole('button', { name: 'Next' }));

    expect(mockSetOptions).toHaveBeenCalledWith({ animation: 'none' });
    expect(mockPush).toHaveBeenCalledWith('/meso-editor/new');
  });

  test('a stopped block offers neither', async () => {
    const mesocycle = await repositories().mesocycleRepo.getById(WORKOUT_FIXTURE_IDS.mesocycle);
    await repositories().mesocycleRepo.update({ ...mesocycle!, status: 'abandoned' });
    renderRoute();
    await screen.findByText('Week 1 Day 1');

    expect(screen.queryByRole('button', { name: 'Plan a new cycle' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Copy current cycle' })).toBeNull();
    expect(screen.queryByText('Cycle finished')).toBeNull();
  });
});
