// Workout screen model — task 088 (08.7 · Тренировка; 05 · Workout Execution & Logging). The
// screen gets one ready shape instead of stitching several queries together in a component. The
// session tree is assembled by `SessionTreeRepository`; this only maps it, with the rules from
// `domain/workoutViewRules.ts`. Storage is the source of truth: every workout mutation writes there
// and the screen re-reads this model, so nothing here is cached between calls.

import { loadEquipmentOf } from '@domain/bodyWeightLoad';
import type { Equipment, MuscleGroup } from '@domain/catalog';
import type {
  ExerciseSettings,
  IntervalConfig,
  IntervalStepSec,
  PowerLoad,
} from '@domain/exerciseConfig';
import { exerciseSettingsFor } from '@domain/exerciseSettingsBuilders';
import { powerCeilingHint, type PowerCeilingHint } from '@domain/powerCeilingHint';
import { NotFoundError } from '@domain/errors';
import type {
  RoundLog,
  Session,
  SessionExerciseStatus,
  SetLog,
  SetTarget,
  TargetIndicator,
} from '@domain/execution';
import { currentSession } from '@domain/mesoGridBuilders';
import type { ProgressionSettings } from '@domain/mesocycle';
import type { WeightUnit } from '@domain/weightUnit';
import { canFinishMesocycle } from '@domain/mesocycleLifecycle';
import { isDeloadWeek } from '@domain/mesocycleWeeks';
import { DEFAULT_GET_READY_SEC } from '@domain/intervalTimer';
import { deloadGuideReps } from '@domain/progressionDeload';
import { restBetweenSetsSecOf, restSecFor } from '@domain/restTimerRules';
import { isNotDone, type NotDoneStatus } from '@domain/sessionExerciseStatus';
import { targetIndicatorAtWeight, usesTargetIndicator } from '@domain/progressionTargetIndicator';
import type { WeightSwap } from '@domain/weightSwap';
import { buildWeightSwap } from '@domain/weightSwapRules';
import type { WorkoutMode, WorkoutSlot } from '@domain/workoutView';
import {
  canFinishSession,
  type ExerciseWeightHint,
  exerciseWeightHints,
  previewSourceSession,
  sessionDisplayDate,
  sessionProgress,
  unlockingSlot,
  workoutMode,
} from '@domain/workoutViewRules';
import type { SessionRepository } from '@repositories/session';
import type { SettingsRepository } from '@repositories/settings';
import type {
  SessionExerciseTree,
  SessionTree,
  SessionTreeRepository,
} from '@repositories/sessionTree';

export type WorkoutSessionDeps = {
  sessionTreeRepo: SessionTreeRepository;
  sessionRepo: SessionRepository;
  /** Strength's rest timer lives in Settings (GT-87). */
  settingsRepo: SettingsRepository;
};

/** One set row (08.7, "Строка подхода"). */
export type WorkoutSetRow = {
  setNumber: number;
  targetReps?: number;
  suggestedWeight?: number;
  /**
   * Deload only: the reps to aim for, from what this set did last working week — the same exercise
   * and set number in the session the deload was planned from (05, "Deload-неделя"), cut where the
   * load itself can't be (`deloadGuideReps`). The reps placeholder shows it as a guide; absent when
   * that set wasn't logged there.
   */
  referenceReps?: number;
  /**
   * What was logged, if the row is logged. On a `bodyweight-weighted` exercise `weight` is the
   * added weight and `bodyWeight` the body weight of the moment — the total is their sum, and it
   * stays what it was even after the block's body weight changes (task 105).
   */
  log?: { weight: number; reps: number; bodyWeight?: number };
  /**
   * Present when `targetReps` / `suggestedWeight` are only an estimate, and why (03, "Оценка";
   * task 134.1): the placeholder reads `~15`, the card's note explains, and no indicator follows
   * a Log.
   */
  estimate?: SetTarget['estimate'];
  /** `✓` / `+N` / `−N` — only for a logged row whose set had `targetReps` that weren't an estimate. */
  indicator?: TargetIndicator;
  /**
   * What this set's target is worth at another weight (03, rule 7; task 120) — the screen reads
   * it with `evaluateWeightSwap` for whatever weight the row holds. Absent when the question
   * doesn't arise at all: a deload set, a pure `bodyweight` one, or a weighted bodyweight one
   * while the block has no body weight yet. See `buildWeightSwap`.
   */
  weightSwap?: WeightSwap;
  /** The exercise's first unlogged row, whose Log box gets the accent outline. Live mode only. */
  isFirstUnlogged: boolean;
  /**
   * An unlogged row of an exercise closed without being done, and how: `skipped` along with it
   * (05, "Пропустить упражнение"), or `abandoned` by Stop mesocycle (136). The card shows it as a
   * `Skipped` or `Abandoned` row; absent otherwise.
   */
  notDone?: NotDoneStatus;
};

/**
 * One round row of an interval card (10.1 FR-14): the round's work and the rest after it. The
 * rounds are the plan — there is no separate plan block on the card. Its times come from history,
 * like a set's weight (FR-9): with none, a round has no time yet, its fields are empty, and it can
 * be neither logged nor timed until both are picked (GT-187).
 */
export type WorkoutRoundRow = {
  roundNumber: number;
  /** Planned work, seconds — what the Work field holds until the round is logged. Absent: not picked. */
  workSec?: number;
  /**
   * Planned rest after the round, seconds — the last round's too: it is the rest before the next
   * exercise (FR-6; Artem, 19.10.2026). Absent: not picked.
   */
  restSec?: number;
  /** What was logged, if the round is: the actual work and rest, by hand or by the timer (FR-7). */
  log?: Pick<RoundLog, 'workSec' | 'restSec' | 'restSkipped' | 'completed'>;
  /** The exercise's first unlogged round, whose Log box gets the accent outline. Live mode only. */
  isFirstUnlogged: boolean;
  /** An unlogged round of an exercise closed without being done — as on a set row. */
  notDone?: NotDoneStatus;
};

/**
 * What the exercise's `⋯` menu allows (08.7, "Меню упражнения"). Every flag is `false` outside live
 * mode, where the menu isn't shown.
 */
/**
 * What the `⋯` menu allows for any exercise, whatever its type (08.7, "Меню упражнения"). What a
 * type adds is its own — Add set / Remove last set for the set rows (`SetExerciseActions`), Add
 * round / Remove last round for an interval (`RoundExerciseActions`).
 */
export type WorkoutExerciseActions = {
  canReplace: boolean;
  /** `false` for the first exercise — "Already first". */
  canMoveUp: boolean;
  /** `false` for the last exercise — "Already last". */
  canMoveDown: boolean;
  /** Available whether or not sets are logged; replaced by `canUnskip` once skipped. */
  canSkip: boolean;
  canUnskip: boolean;
  /**
   * Available whether or not sets are logged; with `hasLoggedSets` the confirmation warns that
   * they're deleted too (05, "Удалить упражнение").
   */
  canDelete: boolean;
};

/** The menu's set-row actions, on top of the common ones — a strength or power exercise's. */
export type SetExerciseActions = WorkoutExerciseActions & {
  canAddSet: boolean;
  /** `false` with a single row — "Only one set". */
  canRemoveLastSet: boolean;
};

/** The menu's round actions, on top of the common ones — an interval exercise's (GT-91). */
export type RoundExerciseActions = WorkoutExerciseActions & {
  canAddRound: boolean;
  /** `false` with a single round — "Only one round". */
  canRemoveLastRound: boolean;
};

/**
 * What every exercise card has, whatever its type (08.7, "Карточка упражнения"). What a type adds
 * on top is its own variant of `WorkoutExercise` — the same split as the progression policies
 * (`domain/progressionPolicies.ts`): a card reads its type's fields, and no other type carries them.
 */
type WorkoutExerciseBase = {
  /**
   * The session exercise the card acts on. In preview it's the source session's one — use it as a
   * list key only; there's nothing to act on.
   */
  sessionExerciseId: string;
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment?: Equipment;
  /** `planned` in preview. */
  status: SessionExerciseStatus;
  /**
   * Seconds of rest the timer runs after a set is logged (10.1 FR-5, GT-86). Live mode only, and
   * only where there is a rest: absent on an interval or mobility exercise and on a rest of 0.
   */
  restSec?: number;
  /** Anything logged — the Replace and Delete confirmations warn that it goes. */
  hasLoggedSets: boolean;
  actions: WorkoutExerciseActions;
};

/**
 * What a card made of set rows adds — strength and power. An interval card has rounds instead, and
 * a mobility one a single block, so neither carries these.
 */
type SetRowsWorkoutExercise = WorkoutExerciseBase & {
  /** The unit of every weight on the card — its block's (GT-269). */
  weightUnit: WeightUnit;
  /**
   * Set rows are guided by their target, not scored against it (10.2 P11): no hit indicator, no
   * weight swap. Power and a resistance band; absent on every other exercise.
   */
  isGuided?: boolean;
  /**
   * Every set row — in a skipped or abandoned exercise the unlogged ones carry `notDone`; none in
   * preview.
   */
  rows: WorkoutSetRow[];
  /** Rows planned, for the menu subtitle `2 sets planned · 1 logged`. */
  plannedSetCount: number;
  loggedSetCount: number;
  actions: SetExerciseActions;
};

/** A strength exercise's card. */
export type StrengthWorkoutExercise = SetRowsWorkoutExercise & {
  /** Absent means `strength`, as on `Exercise.type`. */
  type?: 'strength';
  /** Not shown in preview — the day isn't programmed yet. */
  targetRir?: number;
  /**
   * Go heavier / go lighter, from last week's reps (03, rule 3). Live mode only, and not on a
   * skipped exercise — it's advice for doing the sets; absent when there's none.
   */
  weightHints?: ExerciseWeightHint[];
};

/** A power exercise's card (10.2). No RIR on screen (P5) and no weight hints — `ceilingHint` instead. */
export type PowerWorkoutExercise = SetRowsWorkoutExercise & {
  type: 'power';
  /** Kilograms, a level, or none (10.1 FR-2). */
  powerLoad: PowerLoad;
  /**
   * What the weight means, when it isn't what `equipment` says: a power exercise that is its own
   * load reads `bodyweight` whatever it is done on (`loadEquipmentOf`). Absent when it is the same
   * as `equipment`; `equipment` stays what the card prints.
   */
  loadEquipment?: Equipment;
  /**
   * Live mode only: what to say once every set is at the top of the corridor (10.2 P6–P9). Absent
   * while a set still grows.
   */
  ceilingHint?: PowerCeilingHint;
};

/**
 * The column of an interval card that moves week to week (FR-8): its header carries the ⓘ that
 * says how. `rest` gets shorter by `stepSec`, `work` longer; `rounds` and `none` move no column.
 */
export type IntervalProgression = { column: 'rest' | 'work'; stepSec: IntervalStepSec };

/** An interval exercise's card (10.1 FR-14): Work · Rest · Log, and Start timer under it. */
export type IntervalWorkoutExercise = WorkoutExerciseBase & {
  type: 'interval';
  /** Every round — in a skipped or abandoned exercise the unlogged ones carry `notDone`; none in preview. */
  rounds: WorkoutRoundRow[];
  /** Rounds planned, for the menu subtitle `3 rounds planned · 1 logged`. */
  plannedRoundCount: number;
  loggedRoundCount: number;
  /** Absent with the `rounds` or `none` lever. */
  progression?: IntervalProgression;
  /** Get ready before a round started by a tap — Start timer, Skip rest (FR-6), seconds; from Settings (GT-188). */
  getReadySec: number;
  actions: RoundExerciseActions;
};

/**
 * A mobility exercise's card (10.1 FR-10, FR-14; GT-107): one block with its length, a timer and
 * Done. The block is an interval's round in every way that matters — the same `RoundLog`, the same
 * picker, the same timer, run as one round of `workSec` with no rest — so it is carried as one:
 * `rounds` holds the block (none in preview), its length in `workSec`, and `restSec` is never set.
 */
export type MobilityWorkoutExercise = WorkoutExerciseBase & {
  type: 'mobility';
  rounds: WorkoutRoundRow[];
  /** Blocks planned, for the menu subtitle `1 block planned · 0 logged`. */
  plannedRoundCount: number;
  loggedRoundCount: number;
  /** Get ready before the timer's block, from Settings — as an interval's (FR-6, GT-188). */
  getReadySec: number;
};

/** One exercise card (08.7, "Карточка упражнения"), told apart by `type`. */
export type WorkoutExercise =
  | StrengthWorkoutExercise
  | PowerWorkoutExercise
  | IntervalWorkoutExercise
  | MobilityWorkoutExercise;

/** A card of timed rounds rather than set rows — an interval's, or a mobility block. */
export type RoundsWorkoutExercise = IntervalWorkoutExercise | MobilityWorkoutExercise;

/** Whether `exercise` is logged in rounds (`RoundLog`) — the interval timer runs it too. */
export function hasRounds(exercise: WorkoutExercise): exercise is RoundsWorkoutExercise {
  return exercise.type === 'interval' || exercise.type === 'mobility';
}

/** The header's title and subtitle (08.7, "Шапка"). */
export type WorkoutHeader = {
  weekNumber: number;
  dayNumber: number;
  /** UTC ISO: `completedAt` once completed, `startedAt` once started, none before. */
  date?: string;
  mesocycleName: string;
  isDeload: boolean;
  /** The round accent check — completed sessions only. */
  isCompleted: boolean;
  /**
   * The block is `completed` (GT-279): the `Cycle finished` chip stands in the check's place on
   * every session of it. A stopped (`abandoned`) block gets none — see `showCopyMesocycle`.
   */
  isCycleFinished: boolean;
};

/** What the header's `⋯` menu allows for the session (08.7, "Меню шапки"). */
export type WorkoutSessionActions = {
  /** Live, and not a deload session — nothing can be added there (03, rule 6). */
  canAddExercise: boolean;
  /**
   * Live, with an exercise still `planned` — Skip workout skips those (05, "Пропустить
   * тренировку"). Once every exercise is done, Finish takes its place.
   */
  canSkipWorkout: boolean;
  /**
   * The mesocycle is `active` (052). Stop is a mesocycle action, so it's there in every mode that
   * shows the menu — a day of the block opened read-only can still be the one you call the block
   * off from — but a block already closed has nothing to stop, and its sessions open in history,
   * which has no menu at all (08.9).
   */
  canStopMesocycle: boolean;
};

export type WorkoutSessionModel = {
  /** Absent only for the preview of a day whose session doesn't exist yet. */
  sessionId?: string;
  mesoId: string;
  mode: WorkoutMode;
  header: WorkoutHeader;
  /** 0..1, for the progress bar. */
  progress: number;
  exercises: WorkoutExercise[];
  /** The block's unit (GT-269): what its body weight and every weight on its cards are in. */
  weightUnit: WeightUnit;
  /**
   * The block's body weight (task 105), for its bodyweight exercises: it fills a pure one's Weight
   * field and adds onto a weighted one's total. Absent until it's been asked for — the screen then
   * asks the first time a bodyweight exercise comes up.
   */
  bodyWeight?: number;
  actions: WorkoutSessionActions;
  /** The `Finish workout` button: live, and every exercise `completed` or `skipped`. */
  showFinish: boolean;
  /**
   * The `Finish workout` button shown inactive (GT-48): live, but something is still `planned`.
   * It stays in view with a line on what is missing, so a newcomer sees the function exists
   * before it is available. Never true together with `showFinish`.
   */
  showFinishLocked: boolean;
  /**
   * The `Finish mesocycle` button (052): the block is `active` and every session of it is final —
   * this is the last workout, already done. It closes the block by hand; nothing closes it on its
   * own (Artem's review of 052).
   */
  showFinishMesocycle: boolean;
  /**
   * The `Copy current meso` button (04 · Meso Creation Flows, "Завершение мезоцикла"): the block
   * is `completed`, so the next one is usually a week of it copied. It takes the place of
   * `Finish mesocycle`, which only ever shows while the block is still `active` — the two can't
   * both be true.
   *
   * Finishing a block doesn't move the screen off it any more: standing on the workout you just
   * finished is the point, and this is offered from there (Artem, 24.09.2026). Every session of a
   * finished block carries it, not only its last one — it is an action on the block, which is also
   * where its history will go.
   *
   * A stopped (`abandoned`) block gets no button: it was called off, and offering it as the basis
   * of the next one reads as not having noticed.
   *
   * `Plan a new cycle` stands above it, secondary (GT-279): the other way on from a finished block
   * — template or scratch, the same choice `+` on 08.3 offers. Copy stays the primary one.
   *
   * The label says `Copy current meso` (Artem's wording): "current" is the block being stood in,
   * and `Copy` is what the same action is already called on 08.3's finished rows — one word for
   * one thing, rather than a second name for the way into Flow C.
   */
  showCopyMesocycle: boolean;
  /**
   * Read-only only: the session the `Next workout` button opens — the mesocycle's current one (in
   * progress, else the earliest ready; see `currentSession`). Absent when nothing is left to do,
   * and in history mode always — a block that has ended has no next workout (08.9).
   */
  nextSessionId?: string;
  /** Preview only — `Unlocks when you finish Week W Day D`. */
  unlocksAfter?: { weekNumber: number; dayNumber: number };
};

const NO_EXERCISE_ACTIONS: WorkoutExerciseActions = {
  canReplace: false,
  canMoveUp: false,
  canMoveDown: false,
  canSkip: false,
  canUnskip: false,
  canDelete: false,
};

const NO_SET_ACTIONS: SetExerciseActions = {
  ...NO_EXERCISE_ACTIONS,
  canAddSet: false,
  canRemoveLastSet: false,
};

const NO_ROUND_ACTIONS: RoundExerciseActions = {
  ...NO_EXERCISE_ACTIONS,
  canAddRound: false,
  canRemoveLastRound: false,
};

/**
 * The set logs of the session a deload session was planned from, by exercise — where a deload
 * row's `referenceReps` comes from. Empty for any other session.
 */
type ReferenceLogs = ReadonlyMap<string, readonly SetLog[]>;

/**
 * What the rows and cards of one session need beyond the session tree itself: the block's
 * settings and body weight, and — for a deload — the working session it was planned from.
 */
type SessionContext = {
  settings: ProgressionSettings;
  /** The cycle's own copy of each hybrid exercise's config (GT-158), by exercise id. */
  exerciseSettings: Record<string, ExerciseSettings>;
  /** The rest between sets from Settings; absent while its timer is off (GT-87, GT-188). */
  restBetweenSetsSec: number | undefined;
  /** Get ready from Settings (GT-188). */
  getReadySec: number;
  isDeload: boolean;
  /** The block's unit (GT-269). */
  weightUnit: WeightUnit;
  bodyWeight?: number;
  referenceLogs: ReferenceLogs;
};

function referenceLogsOf(source: SessionTree | null): ReferenceLogs {
  const byExercise = new Map<string, SetLog[]>();
  for (const { sessionExercise, setLogs } of source?.exercises ?? []) {
    byExercise.set(sessionExercise.exerciseId, [
      ...(byExercise.get(sessionExercise.exerciseId) ?? []),
      ...setLogs,
    ]);
  }
  return byExercise;
}

function toRows(
  tree: SessionExerciseTree,
  mode: WorkoutMode,
  context: SessionContext,
): WorkoutSetRow[] {
  const { sessionExercise, exercise, setLogs } = tree;
  const exerciseReferenceLogs = context.referenceLogs.get(sessionExercise.exerciseId) ?? [];
  const notDone = isNotDone(sessionExercise.status) ? sessionExercise.status : undefined;
  const firstUnlogged =
    mode === 'live' && notDone === undefined
      ? sessionExercise.setTargets.find(
          (target) => !setLogs.some((log) => log.setNumber === target.setNumber),
        )
      : undefined;

  const rows: WorkoutSetRow[] = [];
  for (const target of sessionExercise.setTargets) {
    const log = setLogs.find((candidate) => candidate.setNumber === target.setNumber);
    const row: WorkoutSetRow = {
      setNumber: target.setNumber,
      isFirstUnlogged: target === firstUnlogged,
    };
    if (notDone !== undefined && !log) {
      row.notDone = notDone;
    }
    if (target.targetReps !== undefined) {
      row.targetReps = target.targetReps;
    }
    if (target.suggestedWeight !== undefined) {
      row.suggestedWeight = target.suggestedWeight;
    }
    if (target.estimate !== undefined) {
      row.estimate = target.estimate;
    }
    // Rule 7 asks only about this set's own target, so every row gets its own: with targets
    // 10 / 10 / 9 the same weight is worth different reps in the third set than in the first.
    // A guided row (power, a band) has no rule 7 either: its weight is the user's choice, and the
    // target is a placeholder (10.2 P4, P11).
    const guided = !usesTargetIndicator(exercise.type, exercise.equipment);
    const weightSwap = guided
      ? undefined
      : buildWeightSwap({
          target,
          settings: context.settings,
          isDeload: context.isDeload,
          equipment: exercise.equipment,
          bodyWeight: context.bodyWeight,
          weightUnit: context.weightUnit,
        });
    if (weightSwap !== undefined) {
      row.weightSwap = weightSwap;
    }
    const reference = exerciseReferenceLogs.find(
      (candidate) => candidate.setNumber === target.setNumber,
    );
    if (reference) {
      const settings = exerciseSettingsFor(context.exerciseSettings, exercise);
      row.referenceReps = deloadGuideReps(
        reference.reps,
        exercise.equipment,
        settings?.type === 'power' ? settings.load : undefined,
      );
    }
    if (log) {
      row.log = { weight: log.weight, reps: log.reps };
      if (log.bodyWeight !== undefined) {
        row.log.bodyWeight = log.bodyWeight;
      }
      const indicator = guided ? undefined : targetIndicatorAtWeight(target, log, weightSwap);
      if (indicator) {
        row.indicator = indicator;
      }
    }
    rows.push(row);
  }
  return rows;
}

function toExercise(
  tree: SessionExerciseTree,
  index: number,
  count: number,
  mode: WorkoutMode,
  context: SessionContext,
): WorkoutExercise {
  const { sessionExercise, exercise } = tree;
  const skipped = sessionExercise.status === 'skipped';

  // What is logged is each type's own count — the set rows' for strength and power.
  const base: Omit<WorkoutExerciseBase, 'hasLoggedSets'> = {
    sessionExerciseId: sessionExercise.id,
    exerciseId: exercise.id,
    name: exercise.name,
    muscleGroup: exercise.muscleGroup,
    status: sessionExercise.status,
    actions:
      mode === 'live'
        ? {
            canReplace: true,
            canMoveUp: index > 0,
            canMoveDown: index < count - 1,
            canSkip: !skipped,
            canUnskip: skipped,
            canDelete: true,
          }
        : NO_EXERCISE_ACTIONS,
  };
  if (exercise.equipment !== undefined) {
    base.equipment = exercise.equipment;
  }
  if (mode === 'live') {
    const restSec = restSecFor(exercise.type, context.restBetweenSetsSec);
    if (restSec !== undefined) {
      base.restSec = restSec;
    }
  }
  if (exercise.type === 'interval') {
    return toIntervalExercise(base, tree, mode, context);
  }
  if (exercise.type === 'mobility') {
    return toMobilityExercise(base, tree, mode, context);
  }
  const sets = toSetRowsExercise(base, tree, mode, context);
  const advises = mode === 'live' && !skipped;
  return exercise.type === 'power'
    ? toPowerExercise(sets, tree, advises, context)
    : toStrengthExercise(sets, tree, advises, context);
}

/** The set rows of a strength or power card, and the menu's set actions, on top of `base`. */
function toSetRowsExercise(
  base: Omit<WorkoutExerciseBase, 'hasLoggedSets'>,
  tree: SessionExerciseTree,
  mode: WorkoutMode,
  context: SessionContext,
): SetRowsWorkoutExercise {
  const { sessionExercise, exercise, setLogs } = tree;
  const loggedSetCount = sessionExercise.setTargets.filter((target) =>
    setLogs.some((log) => log.setNumber === target.setNumber),
  ).length;
  const plannedSetCount = sessionExercise.setTargets.length;
  const model: SetRowsWorkoutExercise = {
    ...base,
    weightUnit: context.weightUnit,
    rows: toRows(tree, mode, context),
    plannedSetCount,
    loggedSetCount,
    hasLoggedSets: loggedSetCount > 0,
    actions: {
      ...base.actions,
      canAddSet: mode === 'live',
      canRemoveLastSet: mode === 'live' && plannedSetCount > 1,
    },
  };
  if (!usesTargetIndicator(exercise.type, exercise.equipment)) {
    model.isGuided = true;
  }
  return model;
}

/** The cycle's plan for an interval exercise — its own copy, else the library's (FR-9). */
function intervalPlanOf(
  { exercise }: SessionExerciseTree,
  context: SessionContext,
): IntervalConfig | undefined {
  const settings = exerciseSettingsFor(context.exerciseSettings, exercise);
  return settings?.type === 'interval' ? settings : undefined;
}

function toRounds(tree: SessionExerciseTree, mode: WorkoutMode): WorkoutRoundRow[] {
  const { sessionExercise, roundLogs } = tree;
  const targets = sessionExercise.setTargets;
  const notDone = isNotDone(sessionExercise.status) ? sessionExercise.status : undefined;
  const logOf = (roundNumber: number) => roundLogs.find((log) => log.roundNumber === roundNumber);
  const firstUnlogged =
    mode === 'live' && notDone === undefined
      ? targets.find((target) => logOf(target.setNumber) === undefined)
      : undefined;

  return targets.map((target) => {
    // A round's times are its target's alone. A target without them has no history behind it, and
    // its fields stay empty — not 0, not the cycle's value: a number that looks set is worse than
    // none (FR-9, GT-187).
    const row: WorkoutRoundRow = {
      roundNumber: target.setNumber,
      isFirstUnlogged: target === firstUnlogged,
    };
    if (target.targetWorkSec !== undefined) {
      row.workSec = target.targetWorkSec;
    }
    if (target.targetRestSec !== undefined) {
      row.restSec = target.targetRestSec;
    }
    const log = logOf(target.setNumber);
    if (log) {
      row.log = { workSec: log.workSec, restSkipped: log.restSkipped, completed: log.completed };
      if (log.restSec !== undefined) {
        row.log.restSec = log.restSec;
      }
    } else if (notDone !== undefined) {
      row.notDone = notDone;
    }
    return row;
  });
}

/** The column the lever moves (FR-8), if it moves one. */
function intervalProgressionOf(
  plan: IntervalConfig | undefined,
): IntervalProgression | undefined {
  switch (plan?.lever) {
    case 'rest':
      return { column: 'rest', stepSec: plan.stepSec };
    case 'workTime':
      return { column: 'work', stepSec: plan.stepSec };
    default:
      return undefined;
  }
}

/**
 * A mobility card: its block on top of `base` (GT-107). Nothing to add or remove from the menu — a
 * mobility exercise is one block (FR-1) — and no rest after it (FR-10).
 */
function toMobilityExercise(
  base: Omit<WorkoutExerciseBase, 'hasLoggedSets'>,
  tree: SessionExerciseTree,
  mode: WorkoutMode,
  context: SessionContext,
): MobilityWorkoutExercise {
  const rounds = toRounds(tree, mode);
  const loggedRoundCount = rounds.filter((round) => round.log !== undefined).length;
  return {
    ...base,
    type: 'mobility',
    rounds,
    plannedRoundCount: rounds.length,
    loggedRoundCount,
    hasLoggedSets: loggedRoundCount > 0,
    getReadySec: context.getReadySec,
  };
}

/** An interval card: its rounds on top of `base`. */
function toIntervalExercise(
  base: Omit<WorkoutExerciseBase, 'hasLoggedSets'>,
  tree: SessionExerciseTree,
  mode: WorkoutMode,
  context: SessionContext,
): IntervalWorkoutExercise {
  const plan = intervalPlanOf(tree, context);
  const rounds = toRounds(tree, mode);
  const loggedRoundCount = rounds.filter((round) => round.log !== undefined).length;
  const model: IntervalWorkoutExercise = {
    ...base,
    type: 'interval',
    rounds,
    plannedRoundCount: rounds.length,
    loggedRoundCount,
    hasLoggedSets: loggedRoundCount > 0,
    getReadySec: context.getReadySec,
    actions: {
      ...base.actions,
      canAddRound: mode === 'live',
      canRemoveLastRound: mode === 'live' && rounds.length > 1,
    },
  };
  // A deload week has no step and no next week for one to land on.
  const progression = context.isDeload ? undefined : intervalProgressionOf(plan);
  if (progression !== undefined) {
    model.progression = progression;
  }
  return model;
}

/** A strength card's own fields on top of `base`. */
function toStrengthExercise(
  base: SetRowsWorkoutExercise,
  { sessionExercise, exercise }: SessionExerciseTree,
  advises: boolean,
  context: SessionContext,
): StrengthWorkoutExercise {
  const model: StrengthWorkoutExercise = { ...base, targetRir: sessionExercise.targetRir };
  if (exercise.type === 'strength') {
    model.type = 'strength';
  }
  if (advises) {
    const weightHints = exerciseWeightHints(sessionExercise.setTargets, context.settings);
    if (weightHints.length > 0) {
      model.weightHints = weightHints;
    }
  }
  return model;
}

/**
 * A power card's own fields on top of `base`. Power has no RIR on screen (10.2 P5): the week's RIR
 * stays in the data for the next block's Start, but there is no badge and no `N RIR` placeholder —
 * a row with no target is just empty.
 *
 * The load is the cycle's own copy, else the library's (FR-8, GT-189) — the one the next week is
 * planned by, so the card never shows a load the targets weren't counted in. "No heavier" and the
 * closed note stay the library's: they say what the gym has, not what the cycle does.
 */
function toPowerExercise(
  base: SetRowsWorkoutExercise,
  tree: SessionExerciseTree,
  advises: boolean,
  context: SessionContext,
): PowerWorkoutExercise {
  const { sessionExercise, exercise } = tree;
  const config = exercise.config?.type === 'power' ? exercise.config : undefined;
  const settings = exerciseSettingsFor(context.exerciseSettings, exercise);
  const load = settings?.type === 'power' ? settings.load : 'weight';
  const model: PowerWorkoutExercise = {
    ...base,
    type: 'power',
    powerLoad: load,
  };
  const loadEquipment = loadEquipmentOf(exercise);
  if (loadEquipment !== exercise.equipment && loadEquipment !== undefined) {
    model.loadEquipment = loadEquipment;
  }
  if (advises && config !== undefined) {
    const hint = powerCeilingHint({
      load,
      noHeavierAvailable: config.noHeavierAvailable,
      tipHidden: config.ceilingTipHidden === true,
      setTargets: sessionExercise.setTargets,
    });
    if (hint !== undefined) {
      // A catalog exercise is read-only, so the flag can't be set on it (see `setNoHeavierAvailable`).
      model.ceilingHint = {
        ...hint,
        canFlagNoHeavier: hint.canFlagNoHeavier && exercise.source === 'custom',
        canHideTip: hint.canHideTip && exercise.source === 'custom',
      };
    }
  }
  return model;
}

/**
 * A live, read-only or history session, from its own tree. `source` is the tree of the session a
 * deload session was planned from (`null` otherwise) — see `referenceReps`. `mesoSessions` is every
 * session of the mesocycle, which answers what `Next workout` opens and whether the block has
 * anything left to train; it is loaded for a read-only session only, and `null` for a live or
 * history one — a live session is itself the proof that the block isn't done, and a closed block
 * has neither a next workout nor a Finish left in it.
 */
function fromTree(
  tree: SessionTree,
  source: SessionTree | null,
  mesoSessions: readonly Session[] | null,
  timers: Pick<SessionContext, 'restBetweenSetsSec' | 'getReadySec'>,
): WorkoutSessionModel {
  const { session, mesocycle, exercises } = tree;
  const mode = workoutMode(session, mesocycle);
  const live = mode === 'live';
  const next = mesoSessions === null ? undefined : currentSession(mesoSessions);
  const header: WorkoutHeader = {
    weekNumber: session.weekNumber,
    dayNumber: session.dayNumber,
    mesocycleName: mesocycle.name,
    isDeload: session.isDeload,
    isCompleted: session.status === 'completed',
    isCycleFinished: mesocycle.status === 'completed',
  };
  const date = sessionDisplayDate(session);
  if (date !== undefined) {
    header.date = date;
  }
  const sessionExercises = exercises.map((exercise) => exercise.sessionExercise);
  const context: SessionContext = {
    settings: mesocycle.progressionSettings,
    exerciseSettings: mesocycle.exerciseSettings ?? {},
    ...timers,
    isDeload: session.isDeload,
    weightUnit: mesocycle.weightUnit,
    referenceLogs: referenceLogsOf(source),
  };
  if (mesocycle.bodyWeight !== undefined) {
    context.bodyWeight = mesocycle.bodyWeight;
  }
  const model: WorkoutSessionModel = {
    sessionId: session.id,
    mesoId: session.mesoId,
    mode,
    header,
    progress: sessionProgress(session, exercises),
    weightUnit: mesocycle.weightUnit,
    exercises: exercises.map((exercise, index) =>
      toExercise(exercise, index, exercises.length, mode, context),
    ),
    actions: {
      canAddExercise: live && !session.isDeload,
      canSkipWorkout: live && !canFinishSession(sessionExercises),
      canStopMesocycle: mesocycle.status === 'active',
    },
    showFinish: live && canFinishSession(sessionExercises),
    showFinishLocked: live && !canFinishSession(sessionExercises),
    showFinishMesocycle: mesoSessions !== null && canFinishMesocycle(mesocycle, mesoSessions),
    showCopyMesocycle: mesocycle.status === 'completed',
  };
  if (mesocycle.bodyWeight !== undefined) {
    model.bodyWeight = mesocycle.bodyWeight;
  }
  if (mode === 'readonly' && next !== undefined) {
    model.nextSessionId = next.id;
  }
  return model;
}

/**
 * The preview of `slot` — its session is `awaiting_source`, or doesn't exist yet (`session`
 * absent): the exercise list of the latest programmed session of the same day, with no rows,
 * targets or actions.
 */
async function previewOf(
  slot: WorkoutSlot,
  session: Session | undefined,
  deps: WorkoutSessionDeps,
): Promise<WorkoutSessionModel> {
  const source = previewSourceSession(slot, await deps.sessionRepo.listByMesoId(slot.mesoId));
  const tree = source && (await deps.sessionTreeRepo.getBySessionId(source.id));
  if (!tree) {
    throw new NotFoundError(
      `Week ${slot.weekNumber}, day ${slot.dayNumber} of mesocycle "${slot.mesoId}" has no programmed session of the same day to preview.`,
    );
  }
  const { weekNumber, dayNumber } = unlockingSlot(slot);
  const model: WorkoutSessionModel = {
    mesoId: slot.mesoId,
    mode: 'preview',
    header: {
      weekNumber: slot.weekNumber,
      dayNumber: slot.dayNumber,
      mesocycleName: tree.mesocycle.name,
      isDeload: session?.isDeload ?? isDeloadWeek(tree.mesocycle.lengthWeeks, slot.weekNumber),
      isCompleted: false,
      isCycleFinished: false,
    },
    progress: 0,
    weightUnit: tree.mesocycle.weightUnit,
    exercises: tree.exercises.map(({ sessionExercise, exercise }) => {
      const base: WorkoutExerciseBase = {
        sessionExerciseId: sessionExercise.id,
        exerciseId: exercise.id,
        name: exercise.name,
        muscleGroup: exercise.muscleGroup,
        status: 'planned',
        hasLoggedSets: false,
        actions: NO_EXERCISE_ACTIONS,
      };
      if (exercise.equipment !== undefined) {
        base.equipment = exercise.equipment;
      }
      // An interval and a mobility exercise keep their type, so their chips read `Intervals` and
      // `Mobility` here too; power has no preview card of its own yet. A preview starts no timer:
      // Get ready is only there for the shape.
      const preview: WorkoutExercise =
        exercise.type === 'interval'
          ? {
              ...base,
              type: 'interval',
              rounds: [],
              plannedRoundCount: 0,
              getReadySec: DEFAULT_GET_READY_SEC,
              loggedRoundCount: 0,
              actions: NO_ROUND_ACTIONS,
            }
          : exercise.type === 'mobility'
            ? {
                ...base,
                type: 'mobility',
                rounds: [],
                plannedRoundCount: 0,
                getReadySec: DEFAULT_GET_READY_SEC,
                loggedRoundCount: 0,
              }
            : {
              ...base,
              weightUnit: tree.mesocycle.weightUnit,
              rows: [],
              plannedSetCount: 0,
              loggedSetCount: 0,
              actions: NO_SET_ACTIONS,
            };
      return preview;
    }),
    actions: {
      canAddExercise: false,
      canSkipWorkout: false,
      canStopMesocycle: tree.mesocycle.status === 'active',
    },
    showFinish: false,
    showFinishLocked: false,
    // A preview is a day still to come, so the block always has it left to train.
    showFinishMesocycle: false,
    // A preview is a day that hasn't been programmed yet, which only exists inside a running
    // block — there is nothing finished here to build the next one from.
    showCopyMesocycle: false,
    unlocksAfter: { weekNumber, dayNumber },
  };
  if (session) {
    model.sessionId = session.id;
  }
  return model;
}

/**
 * The workout screen model of session `sessionId`, in the mode its status calls for: live,
 * read-only, history — any session of a block that has ended (08.9) — or, for an `awaiting_source`
 * session, preview.
 *
 * Rejects with `NotFoundError` if the session doesn't exist, if its mesocycle or one of its
 * exercises is missing, or if a preview has no programmed session of the same day to show.
 */
export async function getWorkoutSession(
  sessionId: string,
  deps: WorkoutSessionDeps,
): Promise<WorkoutSessionModel> {
  const tree = await deps.sessionTreeRepo.getBySessionId(sessionId);
  if (!tree) {
    throw new NotFoundError(`Session "${sessionId}" does not exist.`);
  }
  const mode = workoutMode(tree.session, tree.mesocycle);
  if (mode === 'preview') {
    const { mesoId, weekNumber, dayNumber } = tree.session;
    return previewOf({ mesoId, weekNumber, dayNumber }, tree.session, deps);
  }
  const { isDeload, sourceSessionId, mesoId } = tree.session;
  const source =
    isDeload && sourceSessionId !== undefined
      ? await deps.sessionTreeRepo.getBySessionId(sourceSessionId)
      : null;
  const mesoSessions = mode === 'readonly' ? await deps.sessionRepo.listByMesoId(mesoId) : null;
  const settings = await deps.settingsRepo.read();
  return fromTree(tree, source, mesoSessions, {
    // No rest runs outside a live workout.
    restBetweenSetsSec:
      mode === 'live' ? restBetweenSetsSecOf(settings.restBetweenSets) : undefined,
    getReadySec: settings.getReadySec,
  });
}

/**
 * The workout screen model of a grid cell addressed by week and day — for a day whose session may
 * not exist yet (the `awaiting` cells of the mesocycle overview, 08.7). An existing session is
 * returned as `getWorkoutSession` would; a missing one is a preview.
 *
 * Rejects as `getWorkoutSession` does.
 */
export async function getWorkoutSlot(
  slot: WorkoutSlot,
  deps: WorkoutSessionDeps,
): Promise<WorkoutSessionModel> {
  const sessions = await deps.sessionRepo.listByMesoIdAndWeekNumber(slot.mesoId, slot.weekNumber);
  const existing = sessions.find((session) => session.dayNumber === slot.dayNumber);
  return existing ? getWorkoutSession(existing.id, deps) : previewOf(slot, undefined, deps);
}
