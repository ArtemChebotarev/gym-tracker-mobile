// The mesocycle templates that ship with the app — see 02 · Domain Model ("MesoTemplate") and
// the story "Start cycle from template" (GT-2). A plain TS array like `exerciseCatalog.ts`, for
// the same reasons: ids are hand-picked slugs baked into the app, and every `exerciseId` is
// checked against the exercise catalog by a test rather than trusted.
//
// This is what `npm run catalog:migration` writes into a migration, next to the exercises. Two
// things follow from that, and both are the reason the file changes rarely:
//
// - A template that has reached a phone is there for good. The migration is an upsert, so it
//   corrects a template that exists and adds a new one, but never removes one — a catalog
//   template can only be hidden by the user. A template that is wrong is corrected by a newer
//   migration, not withdrawn.
// - Every edit here needs a new migration (the test "is exactly the catalog this build ships"
//   fails until there is one), so a template goes in once it is settled, not as a draft.
//
// Tags (GT-217) say what a template is filtered by. Focus is read off the week's strength sets:
// `upper` where at least three quarters of them work the upper body (Push / Pull / Legs, 81%),
// `lower` where about half work the legs (Full Body Lower Focus, 50%), `full-body` for a week that
// trains the whole body — every other template, a split like Upper / Lower included, since over
// the week it covers both. `hybrid` marks the templates that mix strength with power, boxing or
// movement work.
//
// GT-265 added the new templates below the first six, one per category and number of days, and two
// more tag groups (research and decisions: Notion, "Training Templates"):
//
// - Narrow focuses next to the broad ones — `arms`, `chest-shoulders`, `quads`, `glutes`, `abs`. A template
//   that prioritizes part of the body keeps its broad tag too (`upper` + `arms`), so it shows under
//   either filter.
// - A level, one per catalog template: `beginner` for Full Body · 2 days and the easy existing ones,
//   `advanced` for the 5-day templates with a priority (and Push / Pull / Legs, the boxing hybrid),
//   `intermediate` for the rest.
//
// A template holds exercises and sets only: reps come from RIR, RIR from the cycle. Sets are 3 for
// a priority muscle and 2 at maintenance, never above 3.
//
// Names carry no number of days: the list appends it itself, from `weekPlan` ("Full Body · 3 days").
// Day names are `Day N` only.
import type { MesoTemplate } from './plan';
import type { Unsaved } from './timestamps';

export const TEMPLATE_CATALOG: readonly Unsaved<MesoTemplate>[] = [
  {
    id: 'upper-lower',
    name: 'Upper / Lower',
    description: 'Upper and lower body on alternating days',
    tags: ['full-body', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'dips-chest-focused-weighted-bodyweight', order: 2, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 3, sets: 2 },
            { exerciseId: 'pull-up-bodyweight', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'bicep-curl-alternating-dumbbell', order: 6, sets: 3 },
            { exerciseId: 'triceps-pushdown-single-arm-cable', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'leg-extension-machine', order: 1, sets: 2 },
            { exerciseId: 'trap-bar-deadlift-barbell', order: 2, sets: 2 },
            { exerciseId: 'front-squat-kettlebell-other', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'face-pull-cable', order: 2, sets: 3 },
            { exerciseId: 'bicep-curl-cable', order: 3, sets: 3 },
            { exerciseId: 'bicep-curl-barbell', order: 4, sets: 3 },
            { exerciseId: 'barbell-row-barbell', order: 5, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 7, sets: 1 },
            { exerciseId: 'triceps-pushdown-single-arm-cable', order: 8, sets: 1 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'seated-leg-curl-machine', order: 1, sets: 2 },
            { exerciseId: 'front-squat-barbell', order: 2, sets: 2 },
            { exerciseId: 'sissy-squat-bodyweight', order: 3, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 4, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'push-pull-legs',
    name: 'Push / Pull / Legs',
    description: 'Push, pull and legs days, with most of the work on the upper body',
    tags: ['upper', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 4, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'lat-pulldown-cable', order: 1, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 2 },
            { exerciseId: 'rear-delt-fly-cable', order: 3, sets: 3 },
            { exerciseId: 'bicep-curl-alternating-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'wrist-curl-dumbbell', order: 6, sets: 3 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'smith-squat-machine', order: 1, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 4, sets: 3 },
            { exerciseId: 'hip-adduction-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'smith-incline-bench-press-machine', order: 1, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'triceps-pushdown-single-arm-cable', order: 4, sets: 2 },
            { exerciseId: 'close-grip-bench-press-barbell', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'lat-pulldown-single-arm-cable', order: 1, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 2 },
            { exerciseId: 'rear-delt-fly-cable', order: 3, sets: 3 },
            { exerciseId: 'bicep-curl-alternating-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'wrist-curl-dumbbell', order: 6, sets: 3 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-starter',
    name: 'Full Body Starter',
    description: 'Two easy full-body days, mostly bodyweight',
    tags: ['full-body', 'beginner'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'lat-pulldown-cable', order: 1, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'bicep-curl-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 5, sets: 2 },
            { exerciseId: 'squat-bodyweight', order: 6, sets: 2 },
            { exerciseId: 'reverse-lunge-bodyweight', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'reverse-lunge-bodyweight', order: 2, sets: 3 },
            { exerciseId: 'calf-raise-bodyweight', order: 3, sets: 3 },
            { exerciseId: 'push-up-bodyweight', order: 4, sets: 2 },
            { exerciseId: 'lat-pulldown-parallel-grip-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 6, sets: 2 },
            { exerciseId: 'bicep-curl-cable', order: 7, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-lower-focus',
    name: 'Full Body Lower Focus',
    description: 'Two full-body days with more legs',
    tags: ['full-body', 'lower', 'beginner'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'goblet-squat-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'reverse-lunge-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 4, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'lat-pulldown-cable', order: 1, sets: 3 },
            { exerciseId: 'push-up-bodyweight', order: 2, sets: 3 },
            { exerciseId: 'rear-delt-fly-machine', order: 3, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'single-leg-rdl-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'glute-bridge-bodyweight', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'upper-lower-boxing-hybrid',
    name: 'Upper / Lower + Boxing Hybrid',
    description: 'Upper and lower days, with power, boxing and a cooldown on the lower ones',
    tags: ['full-body', 'hybrid', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'dips-chest-focused-weighted-bodyweight', order: 2, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 3, sets: 2 },
            { exerciseId: 'pull-up-bodyweight', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'bicep-curl-alternating-dumbbell', order: 6, sets: 3 },
            { exerciseId: 'triceps-pushdown-single-arm-cable', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'leg-extension-machine', order: 1, sets: 2 },
            { exerciseId: 'trap-bar-deadlift-barbell', order: 2, sets: 2 },
            { exerciseId: 'front-squat-kettlebell-other', order: 3, sets: 2 },
            { exerciseId: 'medball-straight-punch-throw', order: 4, sets: 2 },
            { exerciseId: 'medball-hook-throw', order: 5, sets: 2 },
            { exerciseId: 'heavy-bag', order: 6, sets: 3 },
            { exerciseId: 'cooldown', order: 7, sets: 1 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'face-pull-cable', order: 2, sets: 3 },
            { exerciseId: 'bicep-curl-cable', order: 3, sets: 3 },
            { exerciseId: 'bicep-curl-barbell', order: 4, sets: 3 },
            { exerciseId: 'barbell-row-barbell', order: 5, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 7, sets: 1 },
            { exerciseId: 'triceps-pushdown-single-arm-cable', order: 8, sets: 1 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'seated-leg-curl-machine', order: 1, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 2, sets: 2 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'kettlebell-single-arm-push-press', order: 4, sets: 2 },
            { exerciseId: 'box-jump', order: 5, sets: 2 },
            { exerciseId: 'band-punches', order: 6, sets: 6 },
            { exerciseId: 'cooldown', order: 7, sets: 1 },
          ],
        },
      ],
    },
  },
  {
    id: 'hybrid-home-workout',
    name: 'Hybrid Home Workout',
    description: 'Dumbbells, a band and a rope at home: strength, skills and light movement days',
    tags: ['full-body', 'hybrid', 'beginner'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'dumbbell-row-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'push-up-bodyweight', order: 3, sets: 3 },
            { exerciseId: 'shoulder-press-dumbbell', order: 4, sets: 3 },
            { exerciseId: 'lat-pulldown-resistance-band', order: 5, sets: 3 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'bicep-curl-dumbbell', order: 7, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-dumbbell', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'jump-rope', order: 1, sets: 1 },
            { exerciseId: 'reflex-ball', order: 2, sets: 1 },
            { exerciseId: 'mobility', order: 3, sets: 1 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'reverse-crunch-bodyweight', order: 4, sets: 3 },
            { exerciseId: 'crunch-weighted-bodyweight', order: 5, sets: 3 },
            { exerciseId: 'side-plank', order: 6, sets: 4 },
            { exerciseId: 'dead-bug-bodyweight', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'wall-handstand', order: 1, sets: 1 },
            { exerciseId: 'bear-crawl', order: 2, sets: 3 },
            { exerciseId: 'bird-dog-bodyweight', order: 3, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'push-up-bodyweight', order: 1, sets: 3 },
            { exerciseId: 'bent-over-row-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'dead-bug-bodyweight', order: 7, sets: 3 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-2-days',
    name: 'Full Body',
    description: 'Whole body evenly in every session',
    tags: ['full-body', 'beginner'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 2, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 3 },
            { exerciseId: 'lunge-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 3 },
            { exerciseId: 'seated-calf-raise-machine', order: 7, sets: 3 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 3, sets: 3 },
            { exerciseId: 't-bar-row-other', order: 4, sets: 3 },
            { exerciseId: 'ez-curl-barbell', order: 5, sets: 3 },
            { exerciseId: 'cable-crunch-cable', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-3-days',
    name: 'Full Body',
    description: 'Whole body evenly in every session',
    tags: ['full-body', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'bench-press-barbell', order: 2, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 3, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 6, sets: 2 },
            { exerciseId: 'bicep-curl-barbell', order: 7, sets: 2 },
            { exerciseId: 'hanging-leg-raise-bodyweight', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 2, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'shoulder-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 7, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 8, sets: 2 },
            { exerciseId: 'cable-crunch-cable', order: 9, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lunge-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 3, sets: 2 },
            { exerciseId: 'dumbbell-row-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 7, sets: 2 },
            { exerciseId: 'preacher-curl-machine', order: 8, sets: 2 },
            { exerciseId: 'ab-wheel-rollout-other', order: 9, sets: 2 },
            { exerciseId: 'plank', order: 10, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-4-days',
    name: 'Full Body',
    description: 'Whole body evenly in every session',
    tags: ['full-body', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 2, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 4, sets: 2 },
            { exerciseId: 'hip-abduction-machine', order: 5, sets: 2 },
            { exerciseId: 'ez-curl-barbell', order: 6, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bench-press-barbell', order: 1, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 3, sets: 2 },
            { exerciseId: 't-bar-row-other', order: 4, sets: 2 },
            { exerciseId: 'shoulder-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 6, sets: 2 },
            { exerciseId: 'shrug-dumbbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'pull-up-bodyweight', order: 1, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 2, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'cable-crunch-cable', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'seated-leg-curl-machine', order: 1, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 2, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'face-pull-cable', order: 5, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 6, sets: 2 },
            { exerciseId: 'hanging-leg-raise-bodyweight', order: 7, sets: 2 },
            { exerciseId: 'push-up-bodyweight', order: 8, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'full-body-5-days',
    name: 'Full Body',
    description: 'Short whole-body sessions, a little daily',
    tags: ['full-body', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 2, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'ez-curl-barbell', order: 5, sets: 2 },
            { exerciseId: 'hanging-leg-raise-bodyweight', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bench-press-barbell', order: 1, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 2, sets: 2 },
            { exerciseId: 'hip-thrust-machine', order: 3, sets: 2 },
            { exerciseId: 'shoulder-press-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'pull-up-bodyweight', order: 1, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 2, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 3, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 2 },
            { exerciseId: 'dip-bodyweight', order: 2, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'face-pull-cable', order: 5, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'shoulder-press-machine', order: 1, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'incline-curl-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'push-up-bodyweight', order: 5, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'upper-body-focus-2-days',
    name: 'Upper Body Focus',
    description: 'Chest, back and arms grow; legs maintained',
    tags: ['upper', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 3 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 3, sets: 2 },
            { exerciseId: 'dumbbell-row-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 3 },
            { exerciseId: 'goblet-squat-dumbbell', order: 7, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 8, sets: 3 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'chin-up-bodyweight', order: 1, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 3 },
            { exerciseId: 'ez-curl-barbell', order: 3, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 6, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 7, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 8, sets: 3 },
          ],
        },
      ],
    },
  },
  {
    id: 'upper-body-focus-3-days',
    name: 'Upper Body Focus',
    description: 'Chest, back and arms grow; legs maintained',
    tags: ['upper', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'pec-deck-machine', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 3, sets: 3 },
            { exerciseId: 'triceps-pushdown-cable', order: 4, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 5, sets: 2 },
            { exerciseId: 'lat-pulldown-parallel-grip-cable', order: 6, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 7, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'pull-up-bodyweight', order: 1, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 3 },
            { exerciseId: 'shoulder-press-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'bench-press-barbell', order: 5, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 6, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 7, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'ez-curl-barbell', order: 1, sets: 2 },
            { exerciseId: 'hammer-curl-dumbbell', order: 2, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 4, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 5, sets: 3 },
            { exerciseId: 'smith-bench-press-machine', order: 6, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 7, sets: 2 },
            { exerciseId: 'goblet-squat-dumbbell', order: 8, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 9, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'upper-body-focus-4-days',
    name: 'Upper Body Focus',
    description: 'Chest, back and arms grow; legs maintained',
    tags: ['upper', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 3, sets: 3 },
            { exerciseId: 'triceps-pushdown-cable', order: 4, sets: 2 },
            { exerciseId: 'lat-pulldown-parallel-grip-cable', order: 5, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 6, sets: 2 },
            { exerciseId: 'preacher-curl-machine', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bicep-curl-cable', order: 1, sets: 3 },
            { exerciseId: 'shoulder-press-machine', order: 2, sets: 2 },
            { exerciseId: 'goblet-squat-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lat-pulldown-cable', order: 1, sets: 3 },
            { exerciseId: 'chest-supported-row-machine', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'ez-curl-barbell', order: 4, sets: 2 },
            { exerciseId: 'chest-press-machine', order: 5, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 6, sets: 2 },
            { exerciseId: 'skull-crusher-dumbbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'rear-delt-fly-machine', order: 1, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 2, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 3, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'upper-body-focus-5-days',
    name: 'Upper Body Focus',
    description: 'Chest, back and arms grow; legs maintained',
    tags: ['upper', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'dips-chest-focused-bodyweight', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 3, sets: 3 },
            { exerciseId: 'skull-crusher-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 5, sets: 2 },
            { exerciseId: 'pull-up-bodyweight', order: 6, sets: 2 },
            { exerciseId: 'ez-curl-barbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 2, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lat-pulldown-cable', order: 1, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 6, sets: 2 },
            { exerciseId: 'triceps-extension-dumbbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'leg-press-machine', order: 1, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 2, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'preacher-curl-machine', order: 1, sets: 3 },
            { exerciseId: 'bicep-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 3, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 4, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 5, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 6, sets: 2 },
            { exerciseId: 'straight-arm-pulldown-cable', order: 7, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'lower-body-focus-2-days',
    name: 'Lower Body Focus',
    description: 'Legs and glutes grow; upper maintained',
    tags: ['lower', 'quads', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'hack-squat-machine', order: 1, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 3 },
            { exerciseId: 'hip-thrust-barbell', order: 3, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 7, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'hip-abduction-machine', order: 5, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 6, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 7, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 8, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 9, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'lower-body-focus-3-days',
    name: 'Lower Body Focus',
    description: 'Legs and glutes grow; upper maintained',
    tags: ['lower', 'quads', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'squat-barbell', order: 1, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'hip-abduction-machine', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 7, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 3, sets: 2 },
            { exerciseId: 'cable-kickback-cable', order: 4, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 5, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 7, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'hip-thrust-barbell', order: 1, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'hack-squat-machine', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'chest-press-machine', order: 5, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 6, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 7, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'lower-body-focus-4-days',
    name: 'Lower Body Focus',
    description: 'Legs and glutes grow; upper maintained',
    tags: ['lower', 'quads', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'squat-barbell', order: 1, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'hip-abduction-machine', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'cable-kickback-cable', order: 1, sets: 3 },
            { exerciseId: 'bench-press-dumbbell', order: 2, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 4, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 5, sets: 2 },
            { exerciseId: 'ez-curl-barbell', order: 6, sets: 3 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'hip-thrust-barbell', order: 1, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 2, sets: 2 },
            { exerciseId: 'incline-curl-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 3 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'lower-body-focus-5-days',
    name: 'Lower Body Focus',
    description: 'Legs and glutes grow; upper maintained',
    tags: ['lower', 'quads', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'squat-barbell', order: 1, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'cable-kickback-cable', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bench-press-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 2, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 4, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 5, sets: 2 },
            { exerciseId: 'ez-curl-barbell', order: 6, sets: 3 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 3, sets: 2 },
            { exerciseId: 'hip-abduction-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'seated-row-cable', order: 1, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 2, sets: 2 },
            { exerciseId: 'incline-curl-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 3 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'hip-thrust-barbell', order: 1, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'hack-squat-machine', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 5, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'arms-focus-3-days',
    name: 'Arms Focus',
    description: 'Biceps, triceps and shoulders grow',
    tags: ['upper', 'arms', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'skull-crusher-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 2, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 6, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 7, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'ez-curl-barbell', order: 1, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 4, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 5, sets: 2 },
            { exerciseId: 'rear-delt-fly-machine', order: 6, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 7, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'shoulder-press-machine', order: 2, sets: 3 },
            { exerciseId: 'hammer-curl-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'triceps-pushdown-cable', order: 4, sets: 3 },
            { exerciseId: 'goblet-squat-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'arms-focus-4-days',
    name: 'Arms Focus',
    description: 'Biceps, triceps and shoulders grow',
    tags: ['upper', 'arms', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'triceps-pushdown-cable', order: 1, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 2, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 5, sets: 2 },
            { exerciseId: 'hip-thrust-barbell', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'ez-curl-barbell', order: 1, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 3 },
            { exerciseId: 'rear-delt-fly-machine', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'shoulder-press-machine', order: 1, sets: 3 },
            { exerciseId: 'lateral-raise-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 3, sets: 3 },
            { exerciseId: 'chest-supported-row-machine', order: 4, sets: 3 },
            { exerciseId: 'goblet-squat-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'preacher-curl-machine', order: 1, sets: 3 },
            { exerciseId: 'hammer-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'skull-crusher-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'triceps-extension-cable', order: 4, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 5, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 6, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 7, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'arms-focus-5-days',
    name: 'Arms Focus',
    description: 'Biceps, triceps and shoulders grow',
    tags: ['upper', 'arms', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'skull-crusher-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 2, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'incline-bench-press-dumbbell', order: 4, sets: 2 },
            { exerciseId: 'preacher-curl-machine', order: 5, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 6, sets: 3 },
            { exerciseId: 'wrist-curl-dumbbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 2, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'ez-curl-barbell', order: 1, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 3, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 4, sets: 2 },
            { exerciseId: 'rear-delt-fly-machine', order: 5, sets: 3 },
            { exerciseId: 'reverse-wrist-curl-dumbbell', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 2, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'shoulder-press-machine', order: 2, sets: 3 },
            { exerciseId: 'hammer-curl-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'triceps-extension-cable', order: 4, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 5, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 6, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 7, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'chest-shoulders-biceps-3-days',
    name: 'Chest, Shoulders & Biceps',
    description: 'Chest, shoulders and biceps grow',
    tags: ['upper', 'chest-shoulders', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 2, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 3 },
            { exerciseId: 'ez-curl-barbell', order: 5, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 6, sets: 2 },
            { exerciseId: 'goblet-squat-dumbbell', order: 7, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 8, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'incline-curl-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'hammer-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'bench-press-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 4, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 6, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'rear-delt-fly-machine', order: 2, sets: 3 },
            { exerciseId: 'preacher-curl-machine', order: 3, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 4, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 5, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 6, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 7, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 8, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'chest-shoulders-biceps-4-days',
    name: 'Chest, Shoulders & Biceps',
    description: 'Chest, shoulders and biceps grow',
    tags: ['upper', 'chest-shoulders', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'pec-deck-machine', order: 2, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 3, sets: 2 },
            { exerciseId: 'lateral-raise-cable', order: 4, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 5, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'ez-curl-barbell', order: 1, sets: 3 },
            { exerciseId: 'incline-curl-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'goblet-squat-dumbbell', order: 3, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'rear-delt-fly-machine', order: 2, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 3, sets: 2 },
            { exerciseId: 'cable-fly-cable', order: 4, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 5, sets: 2 },
            { exerciseId: 'chest-supported-row-machine', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'hammer-curl-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'preacher-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 3, sets: 2 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'chest-shoulders-biceps-5-days',
    name: 'Chest, Shoulders & Biceps',
    description: 'Chest, shoulders and biceps grow',
    tags: ['upper', 'chest-shoulders', 'advanced'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'incline-bench-press-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'pec-deck-machine', order: 2, sets: 3 },
            { exerciseId: 'lateral-raise-cable', order: 3, sets: 3 },
            { exerciseId: 'ez-curl-barbell', order: 4, sets: 3 },
            { exerciseId: 'lat-pulldown-cable', order: 5, sets: 2 },
            { exerciseId: 'triceps-pushdown-cable', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'goblet-squat-dumbbell', order: 1, sets: 2 },
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 2, sets: 2 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'standing-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'incline-curl-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'preacher-curl-machine', order: 2, sets: 3 },
            { exerciseId: 'bench-press-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'shoulder-press-machine', order: 4, sets: 3 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
          ],
        },
        {
          dayNumber: 4,
          name: 'Day 4',
          exercises: [
            { exerciseId: 'leg-press-machine', order: 1, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 2, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 3, sets: 2 },
            { exerciseId: 'seated-calf-raise-machine', order: 4, sets: 2 },
          ],
        },
        {
          dayNumber: 5,
          name: 'Day 5',
          exercises: [
            { exerciseId: 'lateral-raise-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'rear-delt-fly-machine', order: 2, sets: 3 },
            { exerciseId: 'hammer-curl-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'chest-press-machine', order: 4, sets: 3 },
            { exerciseId: 'chest-supported-row-machine', order: 5, sets: 2 },
            { exerciseId: 'triceps-extension-overhead-cable', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'glutes-focus-2-days',
    name: 'Glutes Focus',
    description: 'Glutes first, a short upper-body block',
    tags: ['lower', 'glutes', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'hip-thrust-barbell', order: 1, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 3, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'reverse-lunge-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'cable-kickback-cable', order: 3, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'glutes-focus-3-days',
    name: 'Glutes Focus',
    description: 'Glutes first, a short upper-body block',
    tags: ['lower', 'glutes', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'hip-thrust-barbell', order: 1, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 2, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 5, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'cable-kickback-cable', order: 2, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 2, sets: 3 },
            { exerciseId: 'hack-squat-machine', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 5, sets: 2 },
          ],
        },
      ],
    },
  },
  {
    id: 'glutes-abs-2-days',
    name: 'Glutes & Abs',
    description: 'Glutes first, abs daily, short upper block',
    tags: ['lower', 'glutes', 'abs', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'cable-crunch-cable', order: 1, sets: 3 },
            { exerciseId: 'hip-thrust-barbell', order: 2, sets: 3 },
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 3, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 4, sets: 3 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'reverse-lunge-dumbbell', order: 2, sets: 3 },
            { exerciseId: 'cable-kickback-cable', order: 3, sets: 3 },
            { exerciseId: 'seated-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'hanging-leg-raise-bodyweight', order: 7, sets: 3 },
          ],
        },
      ],
    },
  },
  {
    id: 'glutes-abs-3-days',
    name: 'Glutes & Abs',
    description: 'Glutes first, abs daily, short upper block',
    tags: ['lower', 'glutes', 'abs', 'intermediate'],
    source: 'catalog',
    isHidden: false,
    weekPlan: {
      days: [
        {
          dayNumber: 1,
          name: 'Day 1',
          exercises: [
            { exerciseId: 'cable-crunch-cable', order: 1, sets: 3 },
            { exerciseId: 'hip-thrust-barbell', order: 2, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 3, sets: 3 },
            { exerciseId: 'leg-press-machine', order: 4, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 5, sets: 2 },
            { exerciseId: 'bench-press-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'lat-pulldown-cable', order: 7, sets: 2 },
          ],
        },
        {
          dayNumber: 2,
          name: 'Day 2',
          exercises: [
            { exerciseId: 'bulgarian-split-squat-dumbbell', order: 1, sets: 3 },
            { exerciseId: 'cable-kickback-cable', order: 2, sets: 3 },
            { exerciseId: 'leg-extension-machine', order: 3, sets: 2 },
            { exerciseId: 'seated-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'seated-row-cable', order: 5, sets: 2 },
            { exerciseId: 'lateral-raise-dumbbell', order: 6, sets: 2 },
            { exerciseId: 'hanging-leg-raise-bodyweight', order: 7, sets: 3 },
          ],
        },
        {
          dayNumber: 3,
          name: 'Day 3',
          exercises: [
            { exerciseId: 'stiff-legged-deadlift-barbell', order: 1, sets: 3 },
            { exerciseId: 'hip-abduction-machine', order: 2, sets: 3 },
            { exerciseId: 'hack-squat-machine', order: 3, sets: 2 },
            { exerciseId: 'lying-leg-curl-machine', order: 4, sets: 2 },
            { exerciseId: 'shoulder-press-machine', order: 5, sets: 2 },
            { exerciseId: 'ab-wheel-rollout-other', order: 6, sets: 3 },
          ],
        },
      ],
    },
  },

];
