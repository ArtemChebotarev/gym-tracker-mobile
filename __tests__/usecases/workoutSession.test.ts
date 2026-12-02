import { type Equipment, type MuscleGroup, toExerciseId } from '@domain/catalog';
import { NotFoundError } from '@domain/errors';
import type { RoundLog, Session, SessionExercise, SetLog } from '@domain/execution';
import { defaultProgressionSettings, type Mesocycle } from '@domain/mesocycle';
import type { WeightSwap } from '@domain/weightSwap';
import { buildWeightSwap } from '@domain/weightSwapRules';
import type { SqliteDatabase } from '@storage/sqlite/db';
import { SqliteExerciseRepository } from '@storage/sqlite/exerciseRepository';
import { SqliteMesocycleRepository } from '@storage/sqlite/mesocycle';
import { SqliteSessionRepository } from '@storage/sqlite/session';
import { SqliteSessionTreeRepository } from '@storage/sqlite/sessionTree';
import { SqliteSettingsRepository } from '@storage/sqlite/settings';
import { createSqliteWorkoutStore } from '@storage/sqlite/workoutStore';
import { skipExercise } from '@usecases/exerciseSkipping';
import { moveExercise } from '@usecases/exerciseReorder';
import { logSet, unlogSet } from '@usecases/setLogging';
import { addSet } from '@usecases/setRows';
import {
  getWorkoutSession,
  getWorkoutSlot,
  type IntervalWorkoutExercise,
  type MobilityWorkoutExercise,
  type PowerWorkoutExercise,
  type StrengthWorkoutExercise,
  type WorkoutExercise,
  type WorkoutSessionDeps,
} from '@usecases/workoutSession';
import { HEAVY_BAG_CONFIG } from '../fixtures/hybridExercises';
import { STAMPS } from '../fixtures/stamps';
import { withTestDatabase } from '../fixtures/sqliteDatabase';
import { rowsOf } from '../fixtures/workoutCards';

const db = withTestDatabase();

jest.mock('expo-crypto', () => {
  let counter = 0;
  return { randomUUID: () => `generated-id-${(counter += 1)}` };
});

const NOW = '2026-09-18T11:00:00.000Z';

const mesocycle: Mesocycle = {
  ...STAMPS,
  id: 'meso',
  name: 'Upper/lower',
  lengthWeeks: 4,
  daysPerWeek: 2,
  startDate: '2026-09-01T08:00:00.000Z',
  status: 'active',
  origin: { type: 'scratch' },
  progressionSettings: defaultProgressionSettings,
  weightUnit: 'kg',
  createdAt: '2026-09-01T08:00:00.000Z',
};

const CATALOG: [string, string, MuscleGroup, Equipment | undefined][] = [
  ['bench', 'Bench press', 'chest', 'barbell'],
  ['row', 'Cable row', 'back', 'cable'],
  ['squat', 'Back squat', 'quads', 'barbell'],
  ['curl', 'Leg curl', 'hamstrings', undefined],
  ['dip', 'Dip', 'chest', 'bodyweight-weighted'],
  ['pullup', 'Pull-up', 'back', 'bodyweight'],
  ['medball', 'Medball throw', 'fullBody', 'medicine-ball'],
  ['boxjump', 'Box jump', 'quads', 'plyo-box'],
  ['bag', 'Heavy bag', 'fullBody', undefined],
  ['cooldown', 'Cooldown', 'fullBody', undefined],
];

/** The catalog ids that are power exercises — the rest are strength, but for `INTERVAL_IDS`. */
const POWER_IDS = new Set(['medball', 'boxjump']);

/** The catalog ids that are interval exercises, on `HEAVY_BAG_CONFIG`: 2:00 work, 0:45 rest. */
const INTERVAL_IDS = new Set(['bag']);

/** The catalog ids that are mobility exercises — one block each, its length from history. */
const MOBILITY_IDS = new Set(['cooldown']);

function slotSession(week: number, day: number, overrides: Partial<Session> = {}): Session {
  return {
    ...STAMPS,
    id: `w${week}d${day}`,
    mesoId: 'meso',
    weekNumber: week,
    dayNumber: day,
    isDeload: false,
    prescriptionStatus: 'ready',
    status: 'planned',
    ...overrides,
  };
}

function planned(
  sessionId: string,
  exerciseId: string,
  order: number,
  targetReps: (number | undefined)[],
  overrides: Partial<SessionExercise> = {},
): SessionExercise {
  return {
    ...STAMPS,
    id: `${sessionId}-${exerciseId}`,
    sessionId,
    exerciseId,
    order,
    setTargets: targetReps.map((reps, index) =>
      reps === undefined
        ? { setNumber: index + 1, suggestedWeight: 60 }
        : { setNumber: index + 1, targetReps: reps, suggestedWeight: 60 },
    ),
    targetRir: 2,
    status: 'planned',
    ...overrides,
  };
}

/**
 * The swap the domain builds for a set with this target (03, rule 7) — what the row is expected
 * to carry. The numbers behind it are `weightSwapRules`' own tests; this only pins down that the
 * model hands the screen the swap of that set's own target.
 */
function swapOf(targetReps: number, equipment: Equipment, bodyWeight?: number): WeightSwap {
  const swap = buildWeightSwap({
    target: { targetReps, suggestedWeight: 60 },
    settings: defaultProgressionSettings,
    isDeload: false,
    weightUnit: 'kg',
    equipment,
    bodyWeight,
  });
  if (swap === undefined) {
    throw new Error('expected a weight swap');
  }
  return swap;
}

function logOf(sessionExercise: SessionExercise, setNumber: number, reps: number): SetLog {
  return {
    ...STAMPS,
    id: `${sessionExercise.id}-log-${setNumber}`,
    sessionExerciseId: sessionExercise.id,
    exerciseId: sessionExercise.exerciseId,
    setNumber,
    weight: 60,
    reps,
    completedAt: NOW,
  };
}

// Week 1 is done; week 2 day 1 is in progress, week 2 day 2 is ready and gained a leg curl.
const w1d1 = slotSession(1, 1, { status: 'completed', completedAt: '2026-09-01T10:00:00.000Z' });
const w1d2 = slotSession(1, 2, { status: 'completed', completedAt: '2026-09-03T10:00:00.000Z' });
const w2d1 = slotSession(2, 1, { status: 'in_progress', startedAt: '2026-09-18T10:00:00.000Z' });
const w2d2 = slotSession(2, 2);

const w1Bench = planned('w1d1', 'bench', 1, [10, 10], { status: 'completed' });
const w1Squat = planned('w1d2', 'squat', 1, [8], { status: 'completed' });
const bench = planned('w2d1', 'bench', 1, [11, 10, 9]);
const row = planned('w2d1', 'row', 2, [undefined, undefined]);
const w2Squat = planned('w2d2', 'squat', 1, [9]);
const w2Curl = planned('w2d2', 'curl', 2, [12, 12]);

type Setup = {
  sessions?: Session[];
  exercises?: SessionExercise[];
  logs?: SetLog[];
  roundLogs?: RoundLog[];
  mesocycle?: Mesocycle;
};

async function setUp(setup: Setup = {}) {
  const store = db();
  await new SqliteMesocycleRepository(store).create(setup.mesocycle ?? mesocycle);
  const catalog = new SqliteExerciseRepository(store);
  for (const [id, name, muscleGroup, equipment] of CATALOG) {
    await catalog.createCustom({
      id: toExerciseId(id),
      name,
      muscleGroup,
      source: 'catalog',
      isHidden: false,
      ...(equipment ? { equipment } : {}),
      ...(POWER_IDS.has(id)
        ? {
            type: 'power' as const,
            config: {
              type: 'power' as const,
              load: id === 'boxjump' ? ('none' as const) : ('weight' as const),
              noHeavierAvailable: false,
            },
          }
        : {}),
      ...(INTERVAL_IDS.has(id) ? { type: 'interval' as const, config: HEAVY_BAG_CONFIG } : {}),
      ...(MOBILITY_IDS.has(id)
        ? { type: 'mobility' as const, config: { type: 'mobility' as const } }
        : {}),
    });
  }
  const workout = createSqliteWorkoutStore(store);
  const exercises = setup.exercises ?? [w1Bench, w1Squat, bench, row, w2Squat, w2Curl];
  await workout.repos.sessionRepo.createMany(setup.sessions ?? [w1d1, w1d2, w2d1, w2d2]);
  await workout.repos.sessionExerciseRepo.createMany(exercises);
  // Logs hang off the session exercises this setup writes. One for an exercise a test left out
  // was invisible clutter on the in-memory engine and is a row the database refuses (task 118).
  const logs = (setup.logs ?? [logOf(w1Bench, 1, 10), logOf(w1Squat, 1, 8)]).filter((log) =>
    exercises.some((exercise) => exercise.id === log.sessionExerciseId),
  );
  for (const log of logs) {
    await workout.repos.setLogRepo.create(log);
  }
  for (const log of setup.roundLogs ?? []) {
    await workout.repos.roundLogRepo.create(log);
  }
  return { store, workout, deps: depsOver(store) };
}

/**
 * A block whose two sessions are both final and whose own status is `closure` — what Stop and
 * Finish mesocycle leave behind (05): Stop closes whatever was left, and Finish is only offered
 * once nothing is. Its sessions are `w1d1` (completed) and `w1d2` (skipped).
 */
async function closedBlock(closure: 'completed' | 'abandoned'): Promise<WorkoutSessionDeps> {
  const { store, deps } = await setUp({
    sessions: [w1d1, { ...w1d2, status: 'skipped' }],
    exercises: [w1Bench, w1Squat],
  });
  await new SqliteMesocycleRepository(store).update({
    ...mesocycle,
    status: closure,
    completedAt: NOW,
  });
  return deps;
}

function depsOver(store: SqliteDatabase): WorkoutSessionDeps {
  return {
    sessionTreeRepo: new SqliteSessionTreeRepository(store),
    sessionRepo: new SqliteSessionRepository(store),
    settingsRepo: new SqliteSettingsRepository(store),
  };
}

describe('getWorkoutSession — live', () => {
  test('maps header, exercises, rows and flags of a session in progress', async () => {
    const { deps } = await setUp({
      logs: [logOf(bench, 1, 12), logOf(bench, 2, 10)],
    });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.mode).toBe('live');
    expect(model.sessionId).toBe('w2d1');
    expect(model.header).toEqual({
      weekNumber: 2,
      dayNumber: 1,
      date: '2026-09-18T10:00:00.000Z',
      mesocycleName: 'Upper/lower',
      isDeload: false,
      isCompleted: false,
      isCycleFinished: false,
    });
    expect(model.progress).toBeCloseTo(2 / 5);
    expect(model.showFinish).toBe(false);
    // A set is logged, but an exercise is left to do — Skip workout skips it.
    expect(model.actions).toEqual({
      canAddExercise: true,
      canSkipWorkout: true,
      canStopMesocycle: true,
    });

    const [benchCard, rowCard] = model.exercises;
    expect(benchCard).toMatchObject({
      sessionExerciseId: 'w2d1-bench',
      name: 'Bench press',
      muscleGroup: 'chest',
      equipment: 'barbell',
      targetRir: 2,
      status: 'planned',
      plannedSetCount: 3,
      loggedSetCount: 2,
      hasLoggedSets: true,
    });
    expect(rowsOf(benchCard)).toEqual([
      {
        setNumber: 1,
        targetReps: 11,
        suggestedWeight: 60,
        weightSwap: swapOf(11, 'barbell'),
        log: { weight: 60, reps: 12 },
        indicator: { kind: 'over', diff: 1 },
        isFirstUnlogged: false,
      },
      {
        setNumber: 2,
        targetReps: 10,
        suggestedWeight: 60,
        weightSwap: swapOf(10, 'barbell'),
        log: { weight: 60, reps: 10 },
        indicator: { kind: 'hit' },
        isFirstUnlogged: false,
      },
      {
        setNumber: 3,
        targetReps: 9,
        suggestedWeight: 60,
        weightSwap: swapOf(9, 'barbell'),
        isFirstUnlogged: true,
      },
    ]);
    expect(rowCard?.equipment).toBe('cable');
    expect(rowsOf(rowCard)[0]).toEqual({
      setNumber: 1,
      suggestedWeight: 60,
      weightSwap: { unavailable: 'no_history' },
      isFirstUnlogged: true,
    });
    expect(rowsOf(rowCard)[1]?.isFirstUnlogged).toBe(false);
  });

  test('exercise menu flags follow position and row count', async () => {
    const { deps } = await setUp({
      exercises: [bench, planned('w2d1', 'row', 2, [10])],
    });

    const [first, last] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(first?.actions).toEqual({
      canReplace: true,
      canAddSet: true,
      canRemoveLastSet: true,
      canMoveUp: false,
      canMoveDown: true,
      canSkip: true,
      canUnskip: false,
      canDelete: true,
    });
    expect(last?.actions).toMatchObject({
      canRemoveLastSet: false,
      canMoveUp: true,
      canMoveDown: false,
    });
  });

  test('DoD: Skip and Delete are both available once the exercise has a SetLog', async () => {
    const { deps } = await setUp({ logs: [logOf(bench, 1, 11)] });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(benchCard?.hasLoggedSets).toBe(true);
    expect(benchCard?.actions.canSkip).toBe(true);
    expect(benchCard?.actions.canDelete).toBe(true);
  });

  test('a skipped exercise keeps every row and flags the unlogged ones as skipped', async () => {
    const { deps } = await setUp({
      exercises: [{ ...bench, status: 'skipped' }, row],
      logs: [logOf(bench, 1, 11)],
    });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(benchCard).map((setRow) => [setRow.setNumber, setRow.notDone ?? false])).toEqual([
      [1, false],
      [2, 'skipped'],
      [3, 'skipped'],
    ]);
    expect(rowsOf(benchCard).some((setRow) => setRow.isFirstUnlogged)).toBe(false);
    expect(benchCard?.actions).toMatchObject({ canSkip: false, canUnskip: true, canDelete: true });
  });

  test('a skipped exercise with every row logged has no skipped rows', async () => {
    const { deps } = await setUp({
      exercises: [{ ...row, status: 'skipped' }],
      logs: [logOf(row, 1, 10), logOf(row, 2, 10)],
    });

    const [rowCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(rowCard)).toHaveLength(2);
    expect(rowsOf(rowCard).some((setRow) => setRow.notDone !== undefined)).toBe(false);
  });

  test('a ready session not started yet has no date and can be skipped', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w2d2', deps);

    expect(model.mode).toBe('live');
    expect(model.header.date).toBeUndefined();
    expect(model.actions.canSkipWorkout).toBe(true);
    expect(model.progress).toBe(0);
  });

  test('nothing can be added to a deload session', async () => {
    const { deps } = await setUp({
      sessions: [slotSession(4, 1, { isDeload: true })],
      exercises: [planned('w4d1', 'bench', 1, [undefined])],
      logs: [],
    });

    const model = await getWorkoutSession('w4d1', deps);

    expect(model.header.isDeload).toBe(true);
    expect(model.actions.canAddExercise).toBe(false);
  });

  test("deload rows carry last working week's actual reps of the same exercise and set", async () => {
    const w3d1 = slotSession(3, 1, {
      status: 'completed',
      completedAt: '2026-09-15T10:00:00.000Z',
    });
    const w3Bench = planned('w3d1', 'bench', 1, [10, 10, 10], { status: 'completed' });
    const w3Row = planned('w3d1', 'row', 2, [10], { status: 'completed' });
    const deloadBench = planned('w4d1', 'bench', 1, [undefined, undefined]);
    const deloadCurl = planned('w4d1', 'curl', 2, [undefined]);
    const { deps } = await setUp({
      sessions: [w3d1, slotSession(4, 1, { isDeload: true, sourceSessionId: 'w3d1' })],
      exercises: [w3Bench, w3Row, deloadBench, deloadCurl],
      logs: [logOf(w3Bench, 1, 11), logOf(w3Bench, 3, 8), logOf(w3Row, 1, 12)],
    });

    const [benchModel, curlModel] = (await getWorkoutSession('w4d1', deps)).exercises;

    // Set 2 wasn't logged last week — no guide for it rather than a guess.
    expect(rowsOf(benchModel).map((r) => r.referenceReps)).toEqual([11, undefined]);
    // The curl wasn't in last week's session at all.
    expect(rowsOf(curlModel).map((r) => r.referenceReps)).toEqual([undefined]);
  });

  test('deload rows guide by half last week’s reps where the body is the load', async () => {
    const w3d1 = slotSession(3, 1, {
      status: 'completed',
      completedAt: '2026-09-15T10:00:00.000Z',
    });
    const w3Exercises = {
      pullup: planned('w3d1', 'pullup', 1, [10, 10], { status: 'completed' }),
      dip: planned('w3d1', 'dip', 2, [8], { status: 'completed' }),
      boxjump: planned('w3d1', 'boxjump', 3, [5], { status: 'completed' }),
      bench: planned('w3d1', 'bench', 4, [10], { status: 'completed' }),
    };
    const { deps } = await setUp({
      sessions: [w3d1, slotSession(4, 1, { isDeload: true, sourceSessionId: 'w3d1' })],
      exercises: [
        ...Object.values(w3Exercises),
        planned('w4d1', 'pullup', 1, [undefined, undefined]),
        planned('w4d1', 'dip', 2, [undefined]),
        planned('w4d1', 'boxjump', 3, [undefined]),
        planned('w4d1', 'bench', 4, [undefined]),
      ],
      logs: [
        logOf(w3Exercises.pullup, 1, 10),
        logOf(w3Exercises.pullup, 2, 7),
        logOf(w3Exercises.dip, 1, 8),
        logOf(w3Exercises.boxjump, 1, 5),
        logOf(w3Exercises.bench, 1, 10),
      ],
    });

    const [pullUp, dip, boxJump, benchPress] = (await getWorkoutSession('w4d1', deps)).exercises;

    expect(rowsOf(pullUp).map((r) => r.referenceReps)).toEqual([5, 4]);
    expect(rowsOf(dip).map((r) => r.referenceReps)).toEqual([4]);
    // On a plyo box, but a load of `none`: it weighs what you weigh.
    expect(rowsOf(boxJump).map((r) => r.referenceReps)).toEqual([3]);
    expect(rowsOf(benchPress).map((r) => r.referenceReps)).toEqual([10]);
  });

  test('a deload row goes by the cycle’s power load, the one the card shows', async () => {
    const w3d1 = slotSession(3, 1, {
      status: 'completed',
      completedAt: '2026-09-15T10:00:00.000Z',
    });
    const lastWeek = planned('w3d1', 'medball', 1, [6, 6], { status: 'completed' });
    const { deps } = await setUp({
      sessions: [w3d1, slotSession(4, 1, { isDeload: true, sourceSessionId: 'w3d1' })],
      exercises: [lastWeek, planned('w4d1', 'medball', 1, [undefined, undefined])],
      logs: [logOf(lastWeek, 1, 6), logOf(lastWeek, 2, 5)],
      mesocycle: {
        ...mesocycle,
        exerciseSettings: {
          medball: { type: 'power', load: 'level', noHeavierAvailable: false },
        },
      },
    });

    const [medball] = (await getWorkoutSession('w4d1', deps)).exercises;

    expect(rowsOf(medball).map((r) => r.referenceReps)).toEqual([3, 3]);
  });

  test('rows of a session that is not a deload carry no reference reps', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.exercises.flatMap((e) => rowsOf(e)).some((r) => 'referenceReps' in r)).toBe(false);
  });
});

describe('getWorkoutSession — Finish', () => {
  test('DoD: Finish is not available (shown locked, GT-48) while an exercise is still to do', async () => {
    const { deps } = await setUp({ exercises: [{ ...bench, status: 'completed' }, row] });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.showFinish).toBe(false);
    expect(model.showFinishLocked).toBe(true);
    expect(model.actions.canSkipWorkout).toBe(true);
  });

  test('DoD: Finish shows once every exercise is completed or skipped', async () => {
    const { deps } = await setUp({
      exercises: [
        { ...bench, status: 'completed' },
        { ...row, status: 'skipped' },
      ],
    });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.showFinish).toBe(true);
    expect(model.showFinishLocked).toBe(false);
    // Nothing left to skip: Skip workout gives way to Finish.
    expect(model.actions.canSkipWorkout).toBe(false);
  });

  test('DoD: Finish never shows outside live mode', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w1d1', deps);
    expect(model.showFinish).toBe(false);
    expect(model.showFinishLocked).toBe(false);
  });
});

describe('getWorkoutSession — Finish mesocycle', () => {
  test('DoD: a read-only session with nothing left in the block offers to finish it (052)', async () => {
    const { deps } = await setUp({
      sessions: [w1d1, { ...w1d2, status: 'skipped' }],
      exercises: [w1Bench, w1Squat],
    });

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.showFinishMesocycle).toBe(true);
    // Nothing to move on to — Finish mesocycle stands where `Next workout` would.
    expect(model.nextSessionId).toBeUndefined();
  });

  test('not while a workout is still to be trained', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.showFinishMesocycle).toBe(false);
    expect(model.nextSessionId).toBe('w2d1');
  });

  test('never from a live session — that session is itself what is left', async () => {
    const { deps } = await setUp({ sessions: [w2d1], exercises: [bench, row] });

    expect((await getWorkoutSession('w2d1', deps)).showFinishMesocycle).toBe(false);
  });

  test('not once the block itself is closed — and Stop mesocycle goes with it', async () => {
    const { store, deps } = await setUp({
      sessions: [w1d1, { ...w1d2, status: 'skipped' }],
      exercises: [w1Bench, w1Squat],
    });
    const mesocycleRepo = new SqliteMesocycleRepository(store);
    await mesocycleRepo.update({ ...mesocycle, status: 'completed', completedAt: NOW });

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.showFinishMesocycle).toBe(false);
    expect(model.actions.canStopMesocycle).toBe(false);
  });
});

// The button that takes Finish mesocycle's place once the block is closed, so finishing one
// doesn't have to move the screen off it (Artem, 24.09.2026).
describe('getWorkoutSession — Copy current meso', () => {
  test('a finished block offers the next one', async () => {
    const model = await getWorkoutSession('w1d1', await closedBlock('completed'));

    expect(model.showCopyMesocycle).toBe(true);
    // And the header says so (GT-279).
    expect(model.header.isCycleFinished).toBe(true);
    // The two never show together: one is for a running block, the other for a closed one.
    expect(model.showFinishMesocycle).toBe(false);
  });

  test('not while the block is still running', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.showCopyMesocycle).toBe(false);
    expect(model.header.isCycleFinished).toBe(false);
  });

  test('never from a stopped block — it was called off, not finished', async () => {
    const model = await getWorkoutSession('w1d1', await closedBlock('abandoned'));

    expect(model.showCopyMesocycle).toBe(false);
    expect(model.header.isCycleFinished).toBe(false);
  });

  test('every session of a finished block carries it, not only its last', async () => {
    const model = await getWorkoutSession('w1d2', await closedBlock('completed'));

    expect(model.showCopyMesocycle).toBe(true);
    expect(model.header.isCycleFinished).toBe(true);
  });
});

describe('getWorkoutSession — read-only', () => {
  test('a completed session is full, dated by completedAt, checked, with no actions', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.mode).toBe('readonly');
    expect(model.header).toMatchObject({ date: '2026-09-01T10:00:00.000Z', isCompleted: true });
    expect(model.progress).toBe(1);
    expect(model.actions).toEqual({
      canAddExercise: false,
      canSkipWorkout: false,
      canStopMesocycle: true,
    });
    expect(model.exercises[0]?.actions).toEqual({
      canReplace: false,
      canAddSet: false,
      canRemoveLastSet: false,
      canMoveUp: false,
      canMoveDown: false,
      canSkip: false,
      canUnskip: false,
      canDelete: false,
    });
    expect(rowsOf(model.exercises[0]).every((setRow) => !setRow.isFirstUnlogged)).toBe(true);
  });

  test('points Next workout at the session in progress', async () => {
    const { deps } = await setUp();

    expect((await getWorkoutSession('w1d1', deps)).nextSessionId).toBe('w2d1');
  });

  test('points Next workout at the earliest ready session when none is in progress', async () => {
    const { deps } = await setUp({
      sessions: [w1d1, w1d2, slotSession(2, 2), slotSession(2, 1)],
      exercises: [w1Bench, w1Squat, bench, w2Squat],
    });

    expect((await getWorkoutSession('w1d2', deps)).nextSessionId).toBe('w2d1');
  });

  test('no Next workout once nothing is left', async () => {
    const { deps } = await setUp({ sessions: [w1d1, w1d2], exercises: [w1Bench, w1Squat] });

    expect((await getWorkoutSession('w1d2', deps)).nextSessionId).toBeUndefined();
  });

  test('no Next workout outside read-only mode', async () => {
    const { deps } = await setUp();

    expect((await getWorkoutSession('w2d2', deps)).nextSessionId).toBeUndefined();
  });

  test('a skipped session is read-only without the check', async () => {
    const { deps } = await setUp({
      sessions: [slotSession(2, 2, { status: 'skipped' })],
      exercises: [w2Squat],
      logs: [],
    });

    const model = await getWorkoutSession('w2d2', deps);

    expect(model.mode).toBe('readonly');
    expect(model.header.isCompleted).toBe(false);
    expect(model.actions.canSkipWorkout).toBe(false);
  });
});

// The fourth mode (task 128, 08.9 · Мезоцикл (деталь), "History-режим экрана тренировки"): a day of
// a block that has ended, opened from that block's detail screen to be read and left again.
describe('getWorkoutSession — history', () => {
  test.each(['completed', 'abandoned'] as const)(
    'DoD: a session of a %s block opens in history mode',
    async (status) => {
      const model = await getWorkoutSession('w1d1', await closedBlock(status));

      expect(model.mode).toBe('history');
    },
  );

  test('DoD: the same session of an active block stays read-only', async () => {
    const { deps } = await setUp({
      sessions: [w1d1, { ...w1d2, status: 'skipped' }],
      exercises: [w1Bench, w1Squat],
    });

    expect((await getWorkoutSession('w1d1', deps)).mode).toBe('readonly');
  });

  test('DoD: history has no Next workout — a block that has ended has no next day', async () => {
    const deps = await closedBlock('completed');

    // The active block with the very same sessions does offer one, so this is the mode's doing and
    // not an empty block: see "Finish mesocycle" above, where w1d1 is the last workout.
    expect((await getWorkoutSession('w1d1', deps)).nextSessionId).toBeUndefined();
    expect((await getWorkoutSession('w1d2', deps)).nextSessionId).toBeUndefined();
  });

  test('a history session is inert, like read-only: no Finish and no exercise actions', async () => {
    const model = await getWorkoutSession('w1d1', await closedBlock('abandoned'));

    expect(model.showFinish).toBe(false);
    expect(model.showFinishLocked).toBe(false);
    expect(model.showFinishMesocycle).toBe(false);
    expect(model.actions).toEqual({
      canAddExercise: false,
      canSkipWorkout: false,
      canStopMesocycle: false,
    });
    expect(model.exercises[0]?.actions.canReplace).toBe(false);
  });

  test('it still shows everything that was logged — that is what it is for', async () => {
    const model = await getWorkoutSession('w1d1', await closedBlock('completed'));

    expect(model.header).toMatchObject({
      weekNumber: 1,
      dayNumber: 1,
      date: '2026-09-01T10:00:00.000Z',
      mesocycleName: 'Upper/lower',
      isCompleted: true,
    });
    expect(model.progress).toBe(1);
    expect(rowsOf(model.exercises[0])).toHaveLength(2);
    expect(rowsOf(model.exercises[0])[0]?.log).toEqual({ weight: 60, reps: 10 });
    expect((model.exercises[0] as StrengthWorkoutExercise | undefined)?.targetRir).toBe(2);
  });

  test('a session of a still-running block is never history, whatever its own status', async () => {
    const { deps } = await setUp();

    for (const sessionId of ['w1d1', 'w2d1', 'w2d2']) {
      expect((await getWorkoutSession(sessionId, deps)).mode).not.toBe('history');
    }
  });
});

describe('getWorkoutSession — preview', () => {
  test('DoD: an awaiting_source session previews the latest programmed session of its day', async () => {
    const { deps } = await setUp({
      sessions: [
        w1d1,
        w1d2,
        w2d1,
        slotSession(2, 2, { status: 'completed', completedAt: NOW }),
        slotSession(3, 2, { prescriptionStatus: 'awaiting_source' }),
      ],
    });

    const model = await getWorkoutSession('w3d2', deps);

    expect(model.mode).toBe('preview');
    expect(model.sessionId).toBe('w3d2');
    expect(model.header).toEqual({
      weekNumber: 3,
      dayNumber: 2,
      mesocycleName: 'Upper/lower',
      isDeload: false,
      isCompleted: false,
      isCycleFinished: false,
    });
    expect(model.exercises.map((exercise) => exercise.name)).toEqual(['Back squat', 'Leg curl']);
    expect(model.unlocksAfter).toEqual({ weekNumber: 2, dayNumber: 2 });
    expect(model.showFinish).toBe(false);
    expect(model.progress).toBe(0);
  });

  test('preview exercises carry no rows, targets or actions', async () => {
    const { deps } = await setUp();

    const [squat, curl] = (
      await getWorkoutSlot({ mesoId: 'meso', weekNumber: 3, dayNumber: 2 }, deps)
    ).exercises;

    expect(squat).toEqual({
      sessionExerciseId: 'w2d2-squat',
      exerciseId: 'squat',
      name: 'Back squat',
      muscleGroup: 'quads',
      equipment: 'barbell',
      status: 'planned',
      rows: [],
      plannedSetCount: 0,
      weightUnit: 'kg',
      loggedSetCount: 0,
      hasLoggedSets: false,
      actions: expect.objectContaining({ canSkip: false, canDelete: false }),
    });
    expect((squat as StrengthWorkoutExercise | undefined)?.targetRir).toBeUndefined();
    expect(curl?.equipment).toBeUndefined();
  });
});

describe('getWorkoutSlot', () => {
  test('DoD: a day with no session yet previews the latest session of the same day', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSlot({ mesoId: 'meso', weekNumber: 3, dayNumber: 2 }, deps);

    expect(model.mode).toBe('preview');
    expect(model.sessionId).toBeUndefined();
    expect(model.exercises.map((exercise) => exercise.sessionExerciseId)).toEqual([
      'w2d2-squat',
      'w2d2-curl',
    ]);
    expect(model.unlocksAfter).toEqual({ weekNumber: 2, dayNumber: 2 });
  });

  test('the deload week preview is flagged as deload', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSlot({ mesoId: 'meso', weekNumber: 4, dayNumber: 1 }, deps);

    expect(model.header.isDeload).toBe(true);
    expect(model.exercises.map((exercise) => exercise.exerciseId)).toEqual(['bench', 'row']);
  });

  test('a day whose session exists opens that session', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSlot({ mesoId: 'meso', weekNumber: 2, dayNumber: 1 }, deps);

    expect(model.mode).toBe('live');
    expect(model.sessionId).toBe('w2d1');
  });
});

describe('errors', () => {
  test('rejects with NotFoundError for a missing session', async () => {
    const { deps } = await setUp();

    await expect(getWorkoutSession('missing', deps)).rejects.toBeInstanceOf(NotFoundError);
  });

  test('rejects with NotFoundError when a preview has nothing to show', async () => {
    const { deps } = await setUp();

    await expect(
      getWorkoutSlot({ mesoId: 'meso', weekNumber: 3, dayNumber: 5 }, deps),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('storage is the source of truth', () => {
  test('DoD: reloading after mutations restores the same state (simulated restart)', async () => {
    const { store, workout, deps } = await setUp();
    const benchRef = { sessionId: 'w2d1', sessionExerciseId: 'w2d1-bench' };
    const rowRef = { sessionId: 'w2d1', sessionExerciseId: 'w2d1-row' };

    await logSet({ ...benchRef, setNumber: 1 }, { weight: 62.5, reps: 11 }, workout, NOW);
    await logSet({ ...benchRef, setNumber: 2 }, { weight: 62.5, reps: 9 }, workout, NOW);
    await unlogSet({ ...benchRef, setNumber: 2 }, workout);
    await addSet(benchRef, workout);
    await logSet({ ...rowRef, setNumber: 1 }, { weight: 50, reps: 12 }, workout, NOW);
    await skipExercise(rowRef, workout);
    await moveExercise(rowRef, 'up', workout);

    const before = await getWorkoutSession('w2d1', deps);
    // A restart drops every in-memory object but storage: fresh repositories over the same data.
    const after = await getWorkoutSession('w2d1', depsOver(store));

    expect(after).toEqual(before);
    expect(after.exercises.map((exercise) => exercise.sessionExerciseId)).toEqual([
      'w2d1-row',
      'w2d1-bench',
    ]);
    const [rowCard, benchCard] = after.exercises;
    expect(rowCard).toMatchObject({ status: 'skipped', loggedSetCount: 1 });
    expect(rowsOf(rowCard).map((setRow) => setRow.notDone ?? false)).toEqual([false, 'skipped']);
    expect(benchCard).toMatchObject({ plannedSetCount: 4 });
    expect(rowsOf(benchCard).map((setRow) => setRow.log?.weight)).toEqual([
      62.5,
      undefined,
      undefined,
      undefined,
    ]);
    expect(rowsOf(benchCard).find((setRow) => setRow.isFirstUnlogged)?.setNumber).toBe(2);
    expect(after.progress).toBeCloseTo((1 + 2) / 6);
  });
});

describe('getWorkoutSession — weight hints', () => {
  const hinted = (sessionId: string, status: SessionExercise['status'] = 'planned') =>
    planned(sessionId, 'bench', 1, [30, 30, 5], {
      status,
      setTargets: [
        { setNumber: 1, targetReps: 30, suggestedWeight: 1, weightHint: 'increase' },
        { setNumber: 2, targetReps: 30, suggestedWeight: 1, weightHint: 'increase' },
        { setNumber: 3, targetReps: 5, suggestedWeight: 13, weightHint: 'decrease' },
      ],
    });

  test("live: each direction once, with the mesocycle's rep bounds", async () => {
    const { deps } = await setUp({ exercises: [hinted('w2d1'), row], logs: [] });

    const model = await getWorkoutSession('w2d1', deps);

    expect((model.exercises[0] as StrengthWorkoutExercise | undefined)?.weightHints).toEqual([
      { direction: 'increase', reps: defaultProgressionSettings.maxReps },
      { direction: 'decrease', reps: defaultProgressionSettings.minReps },
    ]);
    expect(model.exercises[1]).not.toHaveProperty('weightHints');
  });

  test('none on a skipped exercise', async () => {
    const { deps } = await setUp({ exercises: [hinted('w2d1', 'skipped'), row], logs: [] });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.exercises[0]).not.toHaveProperty('weightHints');
  });

  test('none outside live mode', async () => {
    const { deps } = await setUp({ exercises: [hinted('w1d1', 'completed')], logs: [] });

    const model = await getWorkoutSession('w1d1', deps);

    expect(model.mode).toBe('readonly');
    expect(model.exercises[0]).not.toHaveProperty('weightHints');
  });
});

describe('the block body weight on the workout model (task 105)', () => {
  test('DoD: the model carries the mesocycle body weight, so the rows can fill it in', async () => {
    const { store, deps } = await setUp();
    await new SqliteMesocycleRepository(store).update({ ...mesocycle, bodyWeight: 80 });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.bodyWeight).toBe(80);
  });

  test('absent until it has been asked for', async () => {
    const { deps } = await setUp();

    expect((await getWorkoutSession('w2d1', deps)).bodyWeight).toBeUndefined();
  });

  test('DoD: a logged set keeps the body weight it was logged with', async () => {
    const { store, deps } = await setUp({
      logs: [{ ...logOf(bench, 1, 12), weight: 10, bodyWeight: 80 }],
    });
    // The block weighs more today than when the set was logged (05, "История неизменяема").
    await new SqliteMesocycleRepository(store).update({ ...mesocycle, bodyWeight: 82 });

    const model = await getWorkoutSession('w2d1', deps);

    expect(rowsOf(model.exercises[0])[0]?.log).toEqual({ weight: 10, reps: 12, bodyWeight: 80 });
  });
});

// GT-269: one unit for the block — the screen, its body weight and every card of sets read it.
describe('the block weight unit on the workout model', () => {
  test('a block counted in kilograms says so on the model and on each card of sets', async () => {
    const { deps } = await setUp();

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.weightUnit).toBe('kg');
    expect(model.exercises[0]).toMatchObject({ weightUnit: 'kg' });
  });

  test('a block counted in pounds says pounds, with its numbers as they are', async () => {
    const { store, deps } = await setUp({ logs: [{ ...logOf(bench, 1, 12), weight: 135 }] });
    await new SqliteMesocycleRepository(store).update({ ...mesocycle, weightUnit: 'lb' });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.weightUnit).toBe('lb');
    expect(model.exercises[0]).toMatchObject({ weightUnit: 'lb' });
    expect(rowsOf(model.exercises[0])[0]?.log).toEqual({ weight: 135, reps: 12 });
  });
});

describe('weight swap on the workout data (task 120)', () => {
  test('DoD: every row carries the swap of its own target', async () => {
    const { deps } = await setUp();

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    // Targets 11 / 10 / 9 at the same weight are three different swaps — the same weight in hand
    // is worth different reps in the third set than in the first.
    expect(rowsOf(benchCard).map((row) => row.weightSwap)).toEqual([
      swapOf(11, 'barbell'),
      swapOf(10, 'barbell'),
      swapOf(9, 'barbell'),
    ]);
  });

  test('DoD: a set with no target to move says so instead of going quiet', async () => {
    const { deps } = await setUp();

    const [, rowCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(rowCard).map((row) => row.weightSwap)).toEqual([
      { unavailable: 'no_history' },
      { unavailable: 'no_history' },
    ]);
  });

  test('DoD: no swap on a deload set — its weight is a fraction of a working one', async () => {
    const { deps } = await setUp({
      sessions: [slotSession(4, 1, { isDeload: true })],
      exercises: [planned('w4d1', 'bench', 1, [10])],
      logs: [],
    });

    const [benchCard] = (await getWorkoutSession('w4d1', deps)).exercises;

    expect(rowsOf(benchCard)[0]).not.toHaveProperty('weightSwap');
  });

  test('no swap on a pure bodyweight set — there is no weight to change', async () => {
    const { deps } = await setUp({
      exercises: [planned('w2d1', 'pullup', 1, [10])],
      logs: [],
    });

    const [pullupCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(pullupCard)[0]).not.toHaveProperty('weightSwap');
  });

  test('a weighted bodyweight set swaps on the full load', async () => {
    const { store, deps } = await setUp({
      exercises: [planned('w2d1', 'dip', 1, [7])],
      logs: [],
    });
    await new SqliteMesocycleRepository(store).update({ ...mesocycle, bodyWeight: 83 });

    const [dipCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(dipCard)[0]?.weightSwap).toEqual(swapOf(7, 'bodyweight-weighted', 83));
    expect(rowsOf(dipCard)[0]?.weightSwap).toMatchObject({ baseWeight: 143, bodyWeight: 83 });
  });

  test('no swap on a weighted bodyweight set until the block knows the body weight', async () => {
    const { deps } = await setUp({
      exercises: [planned('w2d1', 'dip', 1, [7])],
      logs: [],
    });

    const [dipCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(dipCard)[0]).not.toHaveProperty('weightSwap');
  });

  test('a set logged at another weight is marked against what that weight was worth', async () => {
    // Set 1 targets 11 reps at 60 kg, which is 15 reps at 50 kg — a close weight, so it still
    // gets a marker, and 15 there is a hit rather than four over.
    const { deps } = await setUp({ logs: [{ ...logOf(bench, 1, 15), weight: 50 }] });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(benchCard)[0]?.indicator).toEqual({ kind: 'hit' });
  });

  test('no marker once the weight is far enough to be an estimate', async () => {
    const { deps } = await setUp({ logs: [{ ...logOf(bench, 1, 20), weight: 40 }] });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(benchCard)[0]?.log).toEqual({ weight: 40, reps: 20 });
    expect(rowsOf(benchCard)[0]).not.toHaveProperty('indicator');
  });

  // Task 134.1: the 26.09.2026 case — 15 done against an estimate of 15 × 4.5 is not a −1.
  test('an estimate carries its reason to the row, and a logged one gets no marker', async () => {
    const estimated: SessionExercise = {
      ...bench,
      setTargets: [
        { setNumber: 1, targetReps: 15, suggestedWeight: 4.5, estimate: 'other_slot' },
        { setNumber: 2, targetReps: 13, suggestedWeight: 4.5, estimate: 'other_slot' },
      ],
    };
    const { deps } = await setUp({
      exercises: [estimated],
      logs: [{ ...logOf(estimated, 1, 14), weight: 4.5 }],
    });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(rowsOf(card)[0]).not.toHaveProperty('indicator');
    expect(rowsOf(card).map((candidate) => candidate.estimate)).toEqual([
      'other_slot',
      'other_slot',
    ]);
  });

  // GT-82, 10.2 P11: a power exercise's rows are guided by the target, never scored against it.
  test('a power exercise is guided: no indicator, no weight swap', async () => {
    const medball = planned('w2d1', 'medball', 1, [6, 6]);
    const { deps } = await setUp({
      exercises: [medball],
      logs: [{ ...logOf(medball, 1, 3), weight: 5 }],
    });
    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(card).toMatchObject({ type: 'power', isGuided: true, powerLoad: 'weight' });
    expect(card).not.toHaveProperty('targetRir');
    expect(rowsOf(card)[0]?.log).toEqual({ weight: 5, reps: 3 });
    expect(rowsOf(card)[0]).not.toHaveProperty('indicator');
    expect(rowsOf(card)[1]).not.toHaveProperty('weightSwap');
  });

  // GT-189, 10.1 FR-8: the card shows the load the cycle plans by — its own copy — not the
  // library's, which may have changed since the exercise joined the cycle.
  test("a power card's load is the cycle's copy, not the library's", async () => {
    const medball = planned('w2d1', 'medball', 2, [6, 6]);
    const { deps } = await setUp({
      exercises: [medball],
      logs: [],
      mesocycle: {
        ...mesocycle,
        exerciseSettings: {
          medball: { type: 'power', load: 'level', noHeavierAvailable: false },
        },
      },
    });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(card).toMatchObject({ type: 'power', powerLoad: 'level' });
  });

  test('a power card of a cycle with no copy shows the library load', async () => {
    const boxjump = planned('w2d1', 'boxjump', 2, [3, 3]);
    const { deps } = await setUp({ exercises: [boxjump], logs: [] });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(card).toMatchObject({ type: 'power', powerLoad: 'none' });
  });

  // GT-86, GT-188, 10.1 FR-5: the rest the timer runs after a set is logged — one from Settings,
  // strength and power alike; a power exercise keeps no rest of its own.
  test('a live card carries the rest from Settings: strength and power alike, 2:00', async () => {
    const medball = planned('w2d1', 'medball', 2, [6, 6]);
    const boxjump = planned('w2d1', 'boxjump', 3, [3, 3]);
    const { deps } = await setUp({ exercises: [bench, medball, boxjump], logs: [] });

    const cards = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(cards.map((card) => card.restSec)).toEqual([120, 120, 120]);
  });

  test('the rest is the one in Settings, and there is none while its timer is off', async () => {
    const medball = planned('w2d1', 'medball', 2, [6, 6]);
    const { store, deps } = await setUp({ exercises: [bench, medball], logs: [] });
    const settingsRepo = new SqliteSettingsRepository(store);
    const settings = await settingsRepo.read();

    await settingsRepo.write({ ...settings, restBetweenSets: { enabled: true, restSec: 90 } });
    const on = (await getWorkoutSession('w2d1', deps)).exercises;
    await settingsRepo.write({ ...settings, restBetweenSets: { enabled: false, restSec: 90 } });
    const off = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(on.map((card) => card.restSec)).toEqual([90, 90]);
    expect(off.map((card) => card.restSec)).toEqual([undefined, undefined]);
  });

  test('a session that is not live carries no rest', async () => {
    const { deps } = await setUp({ logs: [] });

    const cards = (await getWorkoutSession('w1d1', deps)).exercises;

    expect(cards.every((card) => card.restSec === undefined)).toBe(true);
  });

  test('a strength exercise is not guided', async () => {
    const { deps } = await setUp({ logs: [] });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(benchCard).not.toHaveProperty('isGuided');
  });

  test('power at the top of the corridor carries the ceiling hint; a catalog exercise cannot take the flag', async () => {
    const atTop: SessionExercise = {
      ...planned('w2d1', 'medball', 1, [7, 7]),
      setTargets: [
        { setNumber: 1, targetReps: 7, suggestedWeight: 5, weightHint: 'increase' },
        { setNumber: 2, targetReps: 7, suggestedWeight: 5, weightHint: 'increase' },
      ],
    };
    const { deps } = await setUp({ exercises: [atTop], logs: [] });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect((card as PowerWorkoutExercise | undefined)?.ceilingHint).toEqual({
      options: ['heavier', 'add-set'],
      canFlagNoHeavier: false,
      canHideTip: false,
    });
    // Strength's "Go heavier — 30+ reps" is not for power.
    expect(card).not.toHaveProperty('weightHints');
  });

  test('no ceiling hint while a set still grows', async () => {
    const growing: SessionExercise = {
      ...planned('w2d1', 'medball', 1, [7, 4]),
      setTargets: [
        { setNumber: 1, targetReps: 7, suggestedWeight: 5, weightHint: 'increase' },
        { setNumber: 2, targetReps: 4, suggestedWeight: 5 },
      ],
    };
    const { deps } = await setUp({ exercises: [growing], logs: [] });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(card).not.toHaveProperty('ceilingHint');
  });

  // GT-83: a power exercise that is its own load reads as a bodyweight one on the card.
  test('a power exercise whose load is none reads bodyweight, and keeps its own equipment label', async () => {
    const jump = planned('w2d1', 'boxjump', 1, [undefined, undefined]);
    const { deps } = await setUp({ exercises: [jump], logs: [] });

    const [card] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(card).toMatchObject({ equipment: 'plyo-box', loadEquipment: 'bodyweight' });
  });

  test('an exercise whose weight means what its equipment says carries no loadEquipment', async () => {
    const { deps } = await setUp({ logs: [] });

    const [benchCard] = (await getWorkoutSession('w2d1', deps)).exercises;

    expect(benchCard).not.toHaveProperty('loadEquipment');
  });
});

describe('getWorkoutSession — interval rounds (GT-88)', () => {
  // Three rounds of 2:00 with 0:45 after each. The last target has no rest of its own, as a week
  // planned before 19.10.2026 has: the cycle's 0:45 fills it — the rest before the next exercise.
  const bag = planned('w2d1', 'bag', 3, [], {
    setTargets: [
      { setNumber: 1, targetWorkSec: 120, targetRestSec: 45 },
      { setNumber: 2, targetWorkSec: 120, targetRestSec: 45 },
      { setNumber: 3, targetWorkSec: 120 },
    ],
  });

  function roundLog(roundNumber: number, overrides: Partial<RoundLog> = {}): RoundLog {
    return {
      ...STAMPS,
      id: `bag-round-${roundNumber}`,
      sessionExerciseId: bag.id,
      exerciseId: bag.exerciseId,
      roundNumber,
      workSec: 120,
      restSec: 50,
      restSkipped: false,
      completed: true,
      completedAt: NOW,
      ...overrides,
    };
  }

  function intervalCard(model: { exercises: readonly { type?: string }[] }) {
    return model.exercises.find(
      (exercise): exercise is IntervalWorkoutExercise => exercise.type === 'interval',
    );
  }

  test('a mixed workout gives the interval its own card: rounds, their times, the lever', async () => {
    const { deps } = await setUp({ exercises: [bench, row, bag], logs: [] });

    const model = await getWorkoutSession('w2d1', deps);

    expect(model.exercises.map((exercise) => exercise.type)).toEqual([
      undefined,
      undefined,
      'interval',
    ]);
    const card = intervalCard(model);
    expect(card).toMatchObject({
      name: 'Heavy bag',
      type: 'interval',
      plannedRoundCount: 3,
      loggedRoundCount: 0,
      hasLoggedSets: false,
      // `HEAVY_BAG_CONFIG` moves the rest by 15 s a week.
      progression: { column: 'rest', stepSec: 15 },
      // The timer's countdown before a round started by a tap (FR-6), from Settings (GT-188).
      getReadySec: 5,
    });
    expect(card?.rounds).toEqual([
      { roundNumber: 1, workSec: 120, restSec: 45, isFirstUnlogged: true },
      { roundNumber: 2, workSec: 120, restSec: 45, isFirstUnlogged: false },
      // Round 3's target has no rest: the field is empty, not the cycle's 0:45 (GT-187).
      { roundNumber: 3, workSec: 120, isFirstUnlogged: false },
    ]);
    // An interval has no rest timer between sets and no set rows.
    expect(card).not.toHaveProperty('restSec');
    expect(card).not.toHaveProperty('rows');
  });

  test('the Get ready is the one in Settings (GT-188)', async () => {
    const { store, deps } = await setUp({ exercises: [bag], logs: [] });
    const settingsRepo = new SqliteSettingsRepository(store);
    await settingsRepo.write({ ...(await settingsRepo.read()), getReadySec: 8 });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.getReadySec).toBe(8);
  });

  test('live: the menu adds a round and removes the last one (GT-91)', async () => {
    const { deps } = await setUp({ exercises: [bag], logs: [] });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.actions).toMatchObject({ canAddRound: true, canRemoveLastRound: true });
    // An interval has no set rows to add or remove.
    expect(card?.actions).not.toHaveProperty('canAddSet');
  });

  test('live: a single round can’t be removed', async () => {
    const single = { ...bag, setTargets: [{ setNumber: 1, targetWorkSec: 120 }] };
    const { deps } = await setUp({ exercises: [single], logs: [] });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.actions).toMatchObject({ canAddRound: true, canRemoveLastRound: false });
  });

  test('a logged round shows what was done; the next one takes the accent', async () => {
    const { deps } = await setUp({
      exercises: [bench, bag],
      logs: [],
      roundLogs: [roundLog(1, { restSec: undefined, restSkipped: true })],
    });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card).toMatchObject({ loggedRoundCount: 1, hasLoggedSets: true });
    expect(card?.rounds[0]).toEqual({
      roundNumber: 1,
      workSec: 120,
      restSec: 45,
      log: { workSec: 120, restSkipped: true, completed: true },
      isFirstUnlogged: false,
    });
    expect(card?.rounds[1]?.isFirstUnlogged).toBe(true);
  });

  test('a round without times stays empty — not 0, not the cycle’s plan (GT-187); the lever still applies', async () => {
    const timeless = {
      ...bag,
      setTargets: [{ setNumber: 1 }, { setNumber: 2 }],
    };
    const { deps } = await setUp({
      exercises: [timeless],
      logs: [],
      mesocycle: {
        ...mesocycle,
        exerciseSettings: {
          [toExerciseId('bag')]: {
            ...HEAVY_BAG_CONFIG,
            lever: 'workTime',
            stepSec: 5,
          },
        },
      },
    });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.rounds).toEqual([
      { roundNumber: 1, isFirstUnlogged: true },
      { roundNumber: 2, isFirstUnlogged: false },
    ]);
    expect(card?.progression).toEqual({ column: 'work', stepSec: 5 });
  });

  test('a deload week promises no step: no column carries the lever’s ⓘ (GT-105)', async () => {
    const { deps } = await setUp({
      sessions: [slotSession(4, 1, { isDeload: true })],
      exercises: [planned('w4d1', 'bag', 1, [undefined, undefined])],
      logs: [],
    });

    const card = intervalCard(await getWorkoutSession('w4d1', deps));

    expect(card).not.toHaveProperty('progression');
  });

  test('the rounds and none levers move no column', async () => {
    const { deps } = await setUp({
      exercises: [bag],
      logs: [],
      mesocycle: {
        ...mesocycle,
        exerciseSettings: {
          [toExerciseId('bag')]: { ...HEAVY_BAG_CONFIG, lever: 'rounds' },
        },
      },
    });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card).not.toHaveProperty('progression');
  });

  test('a skipped interval keeps its logged rounds; the rest read Skipped', async () => {
    const { deps } = await setUp({
      exercises: [{ ...bag, status: 'skipped' }],
      logs: [],
      roundLogs: [roundLog(1)],
    });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.rounds.map((round) => round.notDone ?? false)).toEqual([
      false,
      'skipped',
      'skipped',
    ]);
    expect(card?.rounds.some((round) => round.isFirstUnlogged)).toBe(false);
  });

  test('a preview keeps the interval’s type, with no rounds', async () => {
    const { deps } = await setUp({ exercises: [bench, bag], logs: [] });

    const model = await getWorkoutSlot({ mesoId: 'meso', weekNumber: 3, dayNumber: 1 }, deps);

    expect(model.mode).toBe('preview');
    expect(intervalCard(model)).toMatchObject({
      type: 'interval',
      rounds: [],
      plannedRoundCount: 0,
    });
  });

  test('read-only: no accent and no actions', async () => {
    const { deps } = await setUp({
      sessions: [{ ...w2d1, status: 'completed', completedAt: NOW }],
      exercises: [bag],
      logs: [],
    });

    const card = intervalCard(await getWorkoutSession('w2d1', deps));

    expect(card?.rounds.some((round) => round.isFirstUnlogged)).toBe(false);
    expect(Object.values(card?.actions ?? {}).some(Boolean)).toBe(false);
  });
});

describe('getWorkoutSession — a mobility block (GT-107)', () => {
  const cooldown = planned('w2d1', 'cooldown', 1, [], {
    setTargets: [{ setNumber: 1, targetWorkSec: 600 }],
  });

  function mobilityCard(model: { exercises: readonly WorkoutExercise[] }) {
    return model.exercises.find(
      (exercise): exercise is MobilityWorkoutExercise => exercise.type === 'mobility',
    );
  }

  test('its own card: one block with its length, no RIR, no rest, nothing for the menu to add', async () => {
    const { deps } = await setUp({ exercises: [bench, cooldown], logs: [] });

    const card = mobilityCard(await getWorkoutSession('w2d1', deps));

    expect(card).toMatchObject({
      name: 'Cooldown',
      type: 'mobility',
      plannedRoundCount: 1,
      loggedRoundCount: 0,
      hasLoggedSets: false,
      getReadySec: 5,
    });
    expect(card?.rounds).toEqual([{ roundNumber: 1, workSec: 600, isFirstUnlogged: true }]);
    expect(card).not.toHaveProperty('restSec');
    expect(card).not.toHaveProperty('rows');
    expect(card).not.toHaveProperty('targetRir');
    expect(card?.actions).not.toHaveProperty('canAddSet');
    expect(card?.actions).not.toHaveProperty('canAddRound');
  });

  test('logged, by the timer or by hand: the block carries its log and the card counts it', async () => {
    const { deps } = await setUp({
      exercises: [cooldown],
      logs: [],
      roundLogs: [
        {
          ...STAMPS,
          id: 'cooldown-block',
          sessionExerciseId: cooldown.id,
          exerciseId: cooldown.exerciseId,
          roundNumber: 1,
          workSec: 540,
          restSkipped: false,
          completed: true,
          completedAt: NOW,
        },
      ],
    });

    const card = mobilityCard(await getWorkoutSession('w2d1', deps));

    expect(card).toMatchObject({ loggedRoundCount: 1, hasLoggedSets: true });
    expect(card?.rounds[0]?.log).toEqual({ workSec: 540, restSkipped: false, completed: true });
  });

  test('a preview keeps its type, with no block', async () => {
    const { deps } = await setUp({ exercises: [bench, cooldown], logs: [] });

    const model = await getWorkoutSlot({ mesoId: 'meso', weekNumber: 3, dayNumber: 1 }, deps);

    expect(mobilityCard(model)).toMatchObject({ type: 'mobility', rounds: [] });
  });
});
