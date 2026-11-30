import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import type { Exercise } from '@domain/catalog';
import type { Session, SessionExercise, SetTarget } from '@domain/execution';
import type { ExerciseConfig, ExerciseSettings } from '@domain/exerciseConfig';
import type { Mesocycle, MesocycleOrigin, ProgressionSettings } from '@domain/mesocycle';
import type { MesoTemplate, WeekPlan } from '@domain/plan';
import type { Settings } from '@repositories/settings';

// The relational shape of 02 · Domain Model, one table per stored entity. What the domain calls a
// value object — `WeekPlan`, `origin`, `progressionSettings`, `setTargets` — stays inside its
// owner as JSON: 02 says WeekPlan is deliberately not a table, and the others are snapshots read
// and written whole, never queried into.
//
// Conventions:
// - ids are the domain's (rule 3 of 07 · Persistence Layer Contract), so every primary key is a
//   text column and nothing auto-increments;
// - timestamps are UTC ISO strings, written by the adapter (domain/timestamps.ts);
// - booleans are integers, SQLite having no boolean of its own;
// - a column is nullable exactly where the domain field is optional;
// - an enum column takes its type from the domain's own union rather than re-listing the values,
//   so adding a status in `domain/` fails here until the schema agrees.
//
// Indexes cover the two queries 07 calls performance-critical — a set log by exercise, and the
// last completed session of a mesocycle's day — plus the foreign keys every join walks. Task 068
// measures them; they are declared here because a schema is cheaper to get right at birth.

const timestamps = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
};

export const exercises = sqliteTable(
  'exercise',
  {
    id: text('id').primaryKey().$type<Exercise['id']>(),
    name: text('name').notNull(),
    muscleGroup: text('muscle_group').notNull().$type<Exercise['muscleGroup']>(),
    source: text('source').notNull().$type<Exercise['source']>(),
    equipment: text('equipment').$type<NonNullable<Exercise['equipment']>>(),
    isHidden: integer('is_hidden', { mode: 'boolean' }).notNull(),
    // `strength` | `power` | `interval` | `mobility` (10 · Hybrid Exercises). The column's own
    // default is what every exercise already on a device becomes when the migration adds it —
    // they were all strength.
    type: text('type').notNull().default('strength').$type<NonNullable<Exercise['type']>>(),
    // Defaults that belong to the exercise's type — power load kind and rest, interval work /
    // rest / get-ready and lever, the "no heavier" flag, mobility length. Null for
    // strength, which has none. A value object read and written whole, so JSON like `weekPlan`.
    config: text('config', { mode: 'json' }).$type<ExerciseConfig>(),
    ...timestamps,
  },
  (table) => [index('exercise_muscle_group').on(table.muscleGroup)],
);

export const templates = sqliteTable('meso_template', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  source: text('source').notNull().$type<MesoTemplate['source']>(),
  description: text('description'),
  // What the template list filters by (GT-217). Plain strings, not `TemplateTag`: a database written
  // by a newer build may hold a tag this one does not know, and the mapper drops it on read.
  tags: text('tags', { mode: 'json' }).notNull().default([]).$type<string[]>(),
  weekPlan: text('week_plan', { mode: 'json' }).notNull().$type<WeekPlan>(),
  isHidden: integer('is_hidden', { mode: 'boolean' }).notNull(),
  ...timestamps,
});

export const mesocycles = sqliteTable(
  'mesocycle',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    lengthWeeks: integer('length_weeks').notNull(),
    daysPerWeek: integer('days_per_week').notNull(),
    startDate: text('start_date'),
    status: text('status').notNull().$type<Mesocycle['status']>(),
    origin: text('origin', { mode: 'json' }).notNull().$type<MesocycleOrigin>(),
    progressionSettings: text('progression_settings', { mode: 'json' })
      .notNull()
      .$type<ProgressionSettings>(),
    // The block's unit (GT-269). The column's default is what every block already on a device
    // becomes when the migration adds it: before GT-269 every weight was in kilograms.
    weightUnit: text('weight_unit').notNull().default('kg').$type<Mesocycle['weightUnit']>(),
    bodyWeight: real('body_weight'),
    // Draft week 1, present only while the mesocycle is `planned` (02 · Domain Model).
    weekPlan: text('week_plan', { mode: 'json' }).$type<WeekPlan>(),
    completedAt: text('completed_at'),
    // Set when the block is put out of sight; the row and everything under it stay (soft delete).
    archivedAt: text('archived_at'),
    // Per-exercise plan parameters of this cycle — interval rounds (only here) / work / rest / get-ready,
    // progression lever and step (10.1, FR-9). Null while the cycle has only strength exercises.
    exerciseSettings: text('exercise_settings', { mode: 'json' }).$type<
      Record<string, ExerciseSettings>
    >(),
    ...timestamps,
  },
  (table) => [index('mesocycle_status').on(table.status)],
);

export const sessions = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    mesoId: text('meso_id')
      .notNull()
      .references(() => mesocycles.id),
    weekNumber: integer('week_number').notNull(),
    dayNumber: integer('day_number').notNull(),
    name: text('name'),
    isDeload: integer('is_deload', { mode: 'boolean' }).notNull(),
    prescriptionStatus: text('prescription_status')
      .notNull()
      .$type<Session['prescriptionStatus']>(),
    status: text('status').notNull().$type<Session['status']>(),
    sourceSessionId: text('source_session_id'),
    plannedDate: text('planned_date'),
    startedAt: text('started_at'),
    completedAt: text('completed_at'),
    ...timestamps,
  },
  (table) => [
    // The source-session lookup of every generation: last completed session of a day.
    index('session_meso_day_status').on(table.mesoId, table.dayNumber, table.status),
    index('session_status').on(table.status),
    // "Пара (mesoId, weekNumber, dayNumber) уникальна" — 02 · Domain Model, Session invariants.
    // Enforced here rather than left to the callers: the two places that write sessions are Start
    // and next-week generation, and the second one guards the slot with a read-then-write check
    // that only this index makes airtight — since task 118 this is the only place the invariant
    // is enforced, rather than one of two.
    uniqueIndex('session_meso_week_day').on(table.mesoId, table.weekNumber, table.dayNumber),
  ],
);

export const sessionExercises = sqliteTable(
  'session_exercise',
  {
    id: text('id').primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => sessions.id),
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    order: integer('order').notNull(),
    setTargets: text('set_targets', { mode: 'json' }).notNull().$type<SetTarget[]>(),
    targetRir: integer('target_rir').notNull(),
    status: text('status').notNull().$type<SessionExercise['status']>(),
    ...timestamps,
  },
  (table) => [index('session_exercise_session').on(table.sessionId, table.order)],
);

export const setLogs = sqliteTable(
  'set_log',
  {
    id: text('id').primaryKey(),
    sessionExerciseId: text('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id),
    // Denormalized on purpose (02 · Domain Model): the whole history of an exercise is one scan,
    // and a swap mid-session leaves logged sets pointing at what was actually done.
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    setNumber: integer('set_number').notNull(),
    weight: real('weight').notNull(),
    bodyWeight: real('body_weight'),
    reps: integer('reps').notNull(),
    rir: integer('rir'),
    completedAt: text('completed_at').notNull(),
    ...timestamps,
  },
  (table) => [
    // 07 · "Критичные по производительности запросы": set logs of one exercise, newest first.
    index('set_log_exercise_completed').on(table.exerciseId, table.completedAt),
    index('set_log_session_exercise').on(table.sessionExerciseId, table.setNumber),
  ],
);

/**
 * One logged interval round, or one mobility block (10 · Hybrid Exercises). Not a nullable-`weight` /
 * `reps` variant of `set_log`: a round's metrics are other fields entirely, and keeping them apart
 * leaves every strength query and constraint as it was.
 */
export const roundLogs = sqliteTable(
  'round_log',
  {
    id: text('id').primaryKey(),
    sessionExerciseId: text('session_exercise_id')
      .notNull()
      .references(() => sessionExercises.id),
    // Denormalized for the same reason as on `set_log`: one exercise's history is a single scan.
    exerciseId: text('exercise_id')
      .notNull()
      .references(() => exercises.id),
    roundNumber: integer('round_number').notNull(),
    // Actual work time, seconds. For a mobility block, the time it took.
    workSec: integer('work_sec').notNull(),
    // Actual rest taken after the round, seconds; null where there was none to take.
    restSec: integer('rest_sec'),
    // The rest was skipped on the spot — a one-off, which never moves the plan (FR-6, FR-8).
    restSkipped: integer('rest_skipped', { mode: 'boolean' }).notNull().default(false),
    // False for a round cut short by "End early": logged with the time it ran, counted as not
    // done, so the plan repeats (FR-6).
    completed: integer('completed', { mode: 'boolean' }).notNull(),
    completedAt: text('completed_at').notNull(),
    ...timestamps,
  },
  (table) => [
    index('round_log_exercise_completed').on(table.exerciseId, table.completedAt),
    index('round_log_session_exercise').on(table.sessionExerciseId, table.roundNumber),
  ],
);

/**
 * Settings is one document, not a table of records (07 · Persistence Layer Contract), so this
 * table holds a single row, always at {@link SETTINGS_ROW_ID}, and carries no timestamps — the
 * repository is the only writer and never inserts a second one.
 */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey().default(1),
  defaultProgressionSettings: text('default_progression_settings', { mode: 'json' })
    .notNull()
    .$type<ProgressionSettings>(),
  weightUnit: text('weight_unit').notNull().$type<Settings['weightUnit']>(),
  // The column's own default is what the row that already exists on a device got when migration
  // 0003 added it (task GT-36) — every flag false. It is the DDL as it shipped, deliberately not
  // `DEFAULT_ONBOARDING`: a flag added to that constant later (`startCycleSeen`, GT-50) is read
  // back as unset by the repository, and changing a column's default in SQLite means recreating
  // the table, which is a rewrite of the user's settings for a value nothing reads.
  onboarding: text('onboarding', { mode: 'json' })
    .notNull()
    .$type<Settings['onboarding']>()
    .default({
      welcomeSeen: false,
      coachmarksSeen: false,
      deloadIntroSeen: false,
    } as Settings['onboarding']),
  // The rest timer between sets (10.1, FR-5): one global setting, on by default, 2:00. Named for
  // strength, which it was first; power uses it too since GT-188 (`Settings.restBetweenSets`) —
  // renaming a column is a migration for a name nothing shows. Not part of progression. Defaults
  // are what the existing row gets when the migration adds the columns.
  strengthRestTimerEnabled: integer('strength_rest_timer_enabled', { mode: 'boolean' })
    .notNull()
    .default(true),
  strengthRestTimerSeconds: integer('strength_rest_timer_seconds').notNull().default(120),
  // Get ready before an interval round (10.1 FR-6, GT-188), seconds: a setting rather than a field
  // of each exercise. 5 is `DEFAULT_GET_READY_SEC`, what the existing row gets.
  getReadySeconds: integer('get_ready_seconds').notNull().default(5),
  // The signals of the timers (10.1 FR-5, FR-6, GT-172): the sound and the vibration, each on or
  // off, both on by default — what the existing row gets.
  signalSound: integer('signal_sound', { mode: 'boolean' }).notNull().default(true),
  signalVibration: integer('signal_vibration', { mode: 'boolean' }).notNull().default(true),
  // The App Store rating prompt (GT-245): how often the app has asked, and when. The existing row
  // gets `{"count":0}` — nothing asked yet.
  reviewPrompt: text('review_prompt', { mode: 'json' })
    .notNull()
    .$type<Settings['reviewPrompt']>()
    .default({ count: 0 }),
});

/** The single settings row's id — see `settings`. */
export const SETTINGS_ROW_ID = 1;
