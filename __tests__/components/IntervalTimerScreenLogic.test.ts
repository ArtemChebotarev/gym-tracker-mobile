import {
  beforeLayout,
  dialMetrics,
  endEarlyMessage,
  intervalSummaryView,
  intervalTimerView,
} from '@components/IntervalTimerScreenLogic';
import { SIZES, TYPOGRAPHY } from '@design/tokens';
import type { IntervalTimerRound } from '@domain/intervalTimer';
import {
  endIntervalTimerEarly,
  intervalTimerAt,
  pauseIntervalTimer,
  skipIntervalRest,
  startIntervalTimer,
} from '@domain/intervalTimerRules';
import type { ActiveIntervalTimer, IntervalTimerExercise } from '@state/intervalTimerStore';

const T0 = 1_000_000;
const S = 1000;

/** Heavy bag, 3 × 2:00, rest 0:45, Get ready 0:05 (canvas 2.1, 2.2). */
const ROUNDS: IntervalTimerRound[] = [1, 2, 3].map((roundNumber) => ({
  roundNumber,
  workSec: 120,
  restSec: 45,
}));
const EXERCISE: IntervalTimerExercise = {
  sessionId: 'session',
  sessionExerciseId: 'bag',
  name: 'Heavy bag',
  totalRounds: 3,
  loggedRoundNumbers: [],
};

function active(at: number, rounds = ROUNDS, exercise = EXERCISE): ActiveIntervalTimer {
  return { exercise, timer: intervalTimerAt(startIntervalTimer(rounds, 5, T0), at) };
}

describe('intervalTimerView', () => {
  test('Get ready before the first round: orange, the round it leads into next', () => {
    const view = intervalTimerView(active(T0 + 2 * S), T0 + 2 * S);
    expect(view).toMatchObject({
      title: 'Heavy bag',
      subtitle: 'Round 1 of 3',
      phase: 'Get ready',
      time: '0:03',
      of: 'of 0:05',
      tone: 'running',
      next: 'Next round 1 · 2:00',
      paused: false,
      canSkipRest: false,
    });
    expect(view?.pill).toBeUndefined();
  });

  test('work (canvas 2.1): the time left of the round, then its rest; its bar fills orange', () => {
    const at = T0 + (5 + 120 + 45 + 36) * S;
    const view = intervalTimerView(active(at), at);
    expect(view).toMatchObject({
      subtitle: 'Round 2 of 3',
      phase: 'Work',
      time: '1:24',
      of: 'of 2:00',
      tone: 'running',
      next: 'Then rest 0:45',
    });
    expect(view?.segments).toEqual([
      { fill: 1, tone: 'done' },
      { fill: expect.closeTo(0.3), tone: 'running' },
      { fill: 0, tone: 'empty' },
    ]);
  });

  test('the last round says just that', () => {
    const at = T0 + (5 + 120 + 45 + 120 + 45 + 10) * S;
    expect(intervalTimerView(active(at), at)?.next).toBe('Last round');
  });

  test('rest (canvas 2.2): the round done, grey, Skip rest offered, the next round named', () => {
    const at = T0 + (5 + 120 + 120 + 45 + 17) * S;
    const view = intervalTimerView(active(at), at);
    expect(view).toMatchObject({
      subtitle: 'Round 2 of 3 done',
      phase: 'Rest',
      time: '0:28',
      of: 'of 0:45',
      tone: 'rest',
      next: 'Next round 3 · 2:00',
      canSkipRest: true,
    });
    // Running: the dial runs down by itself to the end of the rest.
    expect(view?.runsOutAt).toBe(T0 + (5 + 120 + 45 + 120 + 45) * S);
    expect(view?.segments.map((s) => s.tone)).toEqual(['done', 'done', 'empty']);
  });

  test('the rest’s last 5 s are its Get ready (GT-176): orange, a ring of its own, Skip rest kept', () => {
    const at = T0 + (5 + 120 + 45 - 3) * S;
    const view = intervalTimerView(active(at), at);
    expect(view).toMatchObject({
      subtitle: 'Round 1 of 3 done',
      phase: 'Get ready',
      time: '0:03',
      of: 'of 0:05',
      progress: 0.6,
      tone: 'running',
      next: 'Next round 2 · 2:00',
      canSkipRest: true,
    });
    expect(view?.pill).toBeUndefined();
    expect(view?.runsOutAt).toBe(T0 + (5 + 120 + 45) * S);
  });

  test('paused in the rest’s Get ready, it is named so', () => {
    const at = T0 + (5 + 120 + 45 - 3) * S;
    const paused = pauseIntervalTimer(active(at).timer, at);
    const view = intervalTimerView({ exercise: EXERCISE, timer: paused }, at + 60 * S);
    expect(view).toMatchObject({ phase: 'Paused · get ready', tone: 'paused', time: '0:03' });
  });

  test('after a skipped rest (canvas 2.3): Get ready with a Rest skipped pill', () => {
    const at = T0 + (5 + 120 + 10) * S;
    const skipped = skipIntervalRest(active(at).timer, at);
    const view = intervalTimerView({ exercise: EXERCISE, timer: skipped }, at + S);
    expect(view).toMatchObject({ phase: 'Get ready', pill: 'Rest skipped', time: '0:04' });
  });

  test('paused (canvas 2.4): faint, the phase named, the time held', () => {
    const at = T0 + (5 + 36) * S;
    const paused = pauseIntervalTimer(active(at).timer, at);
    const view = intervalTimerView({ exercise: EXERCISE, timer: paused }, at + 60 * S);
    expect(view).toMatchObject({
      phase: 'Paused · work',
      time: '1:24',
      tone: 'paused',
      paused: true,
      next: 'The round goes on from here when you resume.',
    });
    expect(view?.runsOutAt).toBeUndefined();
    expect(view?.segments[0]).toEqual({ fill: expect.closeTo(0.3), tone: 'paused' });
  });

  test('numbers rounds as the exercise does, with rounds logged by hand shown done', () => {
    const exercise = { ...EXERCISE, totalRounds: 4, loggedRoundNumbers: [1] };
    const rounds = [2, 3, 4].map((roundNumber) => ({ roundNumber, workSec: 60, restSec: 30 }));
    const view = intervalTimerView(active(T0 + 10 * S, rounds, exercise), T0 + 10 * S);
    expect(view?.subtitle).toBe('Round 2 of 4');
    expect(view?.segments.map((s) => s.tone)).toEqual(['done', 'running', 'empty', 'empty']);
  });

  test('nothing to show once the block is over', () => {
    expect(intervalTimerView(active(T0 + 10_000 * S), T0 + 10_000 * S)).toBeUndefined();
  });
});

describe('intervalSummaryView', () => {
  test('every round done: how many, and the work and rest they took', () => {
    expect(intervalSummaryView(active(T0 + 10_000 * S))).toEqual({
      title: 'Heavy bag',
      rounds: '3 of 3 rounds',
      totals: '6:00 work · 1:30 rest',
    });
  });

  test('no summary while the block runs, nor after End early', () => {
    expect(intervalSummaryView(active(T0 + 10 * S))).toBeUndefined();
    const ended = endIntervalTimerEarly(active(T0 + 10 * S).timer, T0 + 10 * S);
    expect(intervalSummaryView({ exercise: EXERCISE, timer: ended })).toBeUndefined();
  });

  test('a single round, without rest', () => {
    const one = [{ roundNumber: 1, workSec: 300, restSec: 60 }];
    expect(intervalSummaryView(active(T0 + 10_000 * S, one))).toMatchObject({
      rounds: '1 of 1 round',
      totals: '5:00 work',
    });
  });
});

describe('endEarlyMessage (canvas 6.3, B)', () => {
  test('mid-round: the rounds done, and what the running one will be logged as', () => {
    const at = T0 + (5 + 120 + 45 + 100) * S;
    expect(endEarlyMessage(active(at), at)).toBe(
      'Round 1 is in the log. Round 2 will be logged as 1:40 of 2:00.',
    );
  });

  test('several rounds done, in a rest', () => {
    const at = T0 + (5 + 120 + 45 + 120 + 10) * S;
    expect(endEarlyMessage(active(at), at)).toBe('Rounds 1–2 are in the log.');
  });

  test('before anything was done', () => {
    expect(endEarlyMessage(active(T0 + S), T0 + S)).toBe('Nothing has been logged yet.');
  });

  test('a round not yet a second in', () => {
    const at = T0 + 5 * S + 300;
    expect(endEarlyMessage(active(at), at)).toBe('Round 1 has not started, so it won’t be logged.');
  });
});

describe('a mobility block (GT-107)', () => {
  const COOLDOWN: IntervalTimerExercise = {
    type: 'mobility',
    sessionId: 'session',
    sessionExerciseId: 'cooldown',
    name: 'Cooldown',
    totalRounds: 1,
    loggedRoundNumbers: [],
  };
  const BLOCK: IntervalTimerRound[] = [{ roundNumber: 1, workSec: 600, restSec: 0 }];

  test('runs as one round named for the block: `Mobility`, `Time`, and nothing next', () => {
    const at = T0 + 5 * S + 198 * S;
    expect(intervalTimerView(active(at, BLOCK, COOLDOWN), at)).toMatchObject({
      title: 'Cooldown',
      subtitle: 'Mobility',
      phase: 'Time',
      time: '6:42',
      of: 'of 10:00',
      next: '',
      canSkipRest: false,
    });
  });

  test('Get ready before it keeps its own name', () => {
    expect(intervalTimerView(active(T0, BLOCK, COOLDOWN), T0)?.phase).toBe('Get ready');
  });

  test('done: `Done` and the time it took', () => {
    const at = T0 + 5 * S + 600 * S;
    expect(intervalSummaryView(active(at, BLOCK, COOLDOWN))).toEqual({
      title: 'Cooldown',
      rounds: 'Done',
      totals: '10:00',
    });
  });

  test('End early says what the block will be logged as', () => {
    const at = T0 + 5 * S + 198 * S;
    expect(endEarlyMessage(active(at, BLOCK, COOLDOWN), at)).toBe(
      'It will be logged as 3:18 of 10:00.',
    );
    expect(endEarlyMessage(active(T0, BLOCK, COOLDOWN), T0)).toBe('Nothing has been logged yet.');
  });
});

describe('dialMetrics (GT-263)', () => {
  const FULL = SIZES['size/timer-dial'];
  const CLOCK = TYPOGRAPHY['type/timer-clock'].fontSize;
  const NEXT = 20;

  test('a large iPhone with room to spare: the dial at its full size, the time at its own', () => {
    expect(dialMetrics({ width: 400, height: 600 }, NEXT)).toEqual({
      size: FULL,
      clockFontSize: CLOCK,
    });
  });

  test('a narrow iPhone: the width holds the dial, the time scales down with it', () => {
    const { size, clockFontSize } = dialMetrics({ width: 335, height: 600 }, NEXT);
    expect(size).toBe(335);
    expect(clockFontSize).toBe(Math.round((CLOCK * 335) / FULL));
  });

  test('a short iPhone: the height holds the dial, less the line under it and its gap', () => {
    // 330 of room − 20 for the line − 20 for the gap above it.
    expect(dialMetrics({ width: 335, height: 330 }, NEXT).size).toBe(290);
  });

  test('no room at all draws no dial rather than a negative one', () => {
    expect(dialMetrics({ width: 335, height: 10 }, NEXT).size).toBe(0);
  });

  test('before layout: the screen width inside its side padding, the height unbounded', () => {
    expect(beforeLayout(375)).toEqual({ width: 335, height: Number.POSITIVE_INFINITY });
    expect(dialMetrics(beforeLayout(375), 0).size).toBe(335);
  });
});
