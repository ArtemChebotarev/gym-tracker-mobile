import type { Mesocycle } from '@domain/mesocycle';
import { defaultProgressionSettings } from '@domain/mesocycle';
import {
  formatCyclePeriod,
  formatWeekSummary,
  sourceWeekKey,
  SOURCE_WEEK_HINT,
  toMesocycleOptions,
  weekDayMarks,
  weeksNewestFirst,
} from '@components/MesoSourceWeekStepLogic';
import { STAMPS } from '../fixtures/stamps';

function mesocycle(id: string, name: string): Mesocycle {
  return {
    ...STAMPS,
    id,
    name,
    lengthWeeks: 6,
    daysPerWeek: 3,
    status: 'completed',
    origin: { type: 'scratch' },
    progressionSettings: defaultProgressionSettings,
    weightUnit: 'kg',
  };
}

describe('toMesocycleOptions', () => {
  test('keeps the order it is given — the caller has already sorted them', () => {
    expect(
      toMesocycleOptions([mesocycle('meso-2', 'Upper/Lower'), mesocycle('meso-1', 'Push/Pull')]),
    ).toEqual([
      { value: 'meso-2', label: 'Upper/Lower' },
      { value: 'meso-1', label: 'Push/Pull' },
    ]);
  });
});

describe('toMesocycleOptions, a stopped block (GT-230)', () => {
  test('says it was stopped in its name', () => {
    expect(
      toMesocycleOptions([{ ...mesocycle('meso-3', 'Push/Pull'), status: 'abandoned' }]),
    ).toEqual([{ value: 'meso-3', label: 'Push/Pull (Stopped)' }]);
  });
});

describe('formatCyclePeriod', () => {
  test('from Start to the end, without years inside one year', () => {
    expect(
      formatCyclePeriod({ startDate: '2026-09-01T08:00:00', completedAt: '2026-10-07T19:00:00' }),
    ).toBe('1 Sep – 7 Oct');
  });

  test('with both years when the block crosses New Year', () => {
    expect(
      formatCyclePeriod({ startDate: '2025-12-15T08:00:00', completedAt: '2026-01-20T19:00:00' }),
    ).toBe('15 Dec 2025 – 20 Jan 2026');
  });

  test('nothing when a date is missing', () => {
    expect(formatCyclePeriod({ startDate: '2026-09-01T08:00:00' })).toBeUndefined();
  });
});

describe('weeksNewestFirst', () => {
  test('puts the newest week on top', () => {
    const weeks = [1, 2, 3].map((weekNumber) => ({ weekNumber, days: ['completed' as const] }));
    expect(weeksNewestFirst(weeks).map((week) => week.weekNumber)).toEqual([3, 2, 1]);
  });
});

describe('weekDayMarks', () => {
  test("draws days in the overview grid's three looks", () => {
    expect(
      weekDayMarks({ weekNumber: 1, days: ['completed', 'skipped', 'abandoned', 'planned'] }),
    ).toEqual(['done', 'skip', 'left', 'left']);
  });
});

describe('formatWeekSummary', () => {
  test('a week trained in full', () => {
    expect(formatWeekSummary({ weekNumber: 1, days: ['completed', 'completed'] })).toBe(
      '2 of 2 done',
    );
  });

  test('a week with skipped days', () => {
    expect(
      formatWeekSummary({
        weekNumber: 3,
        days: ['completed', 'skipped', 'completed', 'completed'],
      }),
    ).toBe('3 done · 1 skipped');
  });

  test('a week the block was stopped in', () => {
    expect(
      formatWeekSummary({
        weekNumber: 6,
        days: ['completed', 'abandoned', 'abandoned', 'abandoned'],
      }),
    ).toBe('1 done · 3 not reached');
  });

  // DoD: a week with nothing trained is offered like any other, and says so rather than hiding it.
  test('an untrained week says so', () => {
    expect(formatWeekSummary({ weekNumber: 4, days: ['skipped', 'skipped'] })).toBe(
      '0 done · 2 skipped',
    );
  });
});

describe('SOURCE_WEEK_HINT', () => {
  // DoD: the deload week can't be picked, and the screen says why. It is not a disabled row any
  // more, so this line is the whole of the explanation — it has to mention deload.
  test('explains the missing deload weeks', () => {
    expect(SOURCE_WEEK_HINT).toMatch(/deload/);
  });
});

describe('sourceWeekKey', () => {
  test('separates one selection from another', () => {
    expect(sourceWeekKey('meso-1', 3)).toBe(sourceWeekKey('meso-1', 3));
    expect(sourceWeekKey('meso-1', 3)).not.toBe(sourceWeekKey('meso-1', 4));
    expect(sourceWeekKey('meso-1', 3)).not.toBe(sourceWeekKey('meso-2', 3));
  });
});
