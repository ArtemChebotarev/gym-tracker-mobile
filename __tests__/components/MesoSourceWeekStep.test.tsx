import { fireEvent, render, screen } from '@testing-library/react-native';

import { MesoSourceWeekStep, type MesoSourceWeekStepProps } from '@components/MesoSourceWeekStep';
import { NO_SOURCE_WEEKS_HINT, SOURCE_WEEK_HINT } from '@components/MesoSourceWeekStepLogic';
import { defaultProgressionSettings, type Mesocycle } from '@domain/mesocycle';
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

const SOURCES = [mesocycle('meso-2', 'Upper/Lower'), mesocycle('meso-1', 'Push/Pull')];

function makeProps(overrides: Partial<MesoSourceWeekStepProps> = {}): MesoSourceWeekStepProps {
  return {
    mesocycles: SOURCES,
    selectedMesoId: 'meso-2',
    onChangeMesoId: jest.fn(),
    weeks: [
      { weekNumber: 3, days: ['completed', 'completed', 'completed'] },
      { weekNumber: 4, days: ['completed', 'skipped', 'skipped'] },
    ],
    selectedWeekNumber: 4,
    onChangeWeekNumber: jest.fn(),
    ...overrides,
  };
}

describe('MesoSourceWeekStep', () => {
  test('shows the cycle field and one tile per week, the default selected', () => {
    render(<MesoSourceWeekStep {...makeProps()} />);

    expect(screen.getByRole('button', { name: 'Cycle' })).toBeTruthy();
    expect(screen.getByText('Upper/Lower')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Week 4', selected: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Week 3', selected: false })).toBeTruthy();
  });

  // GT-230: the newest week on top, where the default sits without scrolling.
  test('lists the newest week first', () => {
    render(<MesoSourceWeekStep {...makeProps()} />);

    expect(screen.getAllByRole('radio').map((tile) => tile.props.accessibilityLabel)).toEqual([
      'Week 4',
      'Week 3',
    ]);
  });

  // GT-230: each tile says what became of its days — one mark per day and the same in words.
  test('shows what became of each week', () => {
    render(<MesoSourceWeekStep {...makeProps()} />);

    expect(screen.getByText('3 of 3 done')).toBeTruthy();
    expect(screen.getByText('1 done · 2 skipped')).toBeTruthy();
    expect(screen.getAllByTestId('day-mark-done', { includeHiddenElements: true })).toHaveLength(4);
    expect(screen.getAllByTestId('day-mark-skip', { includeHiddenElements: true })).toHaveLength(2);
  });

  test('shows when the chosen block ran, and that a stopped one was stopped', () => {
    const stopped: Mesocycle = {
      ...SOURCES[0]!,
      status: 'abandoned',
      startDate: '2026-09-01T08:00:00',
      completedAt: '2026-10-07T19:00:00',
    };
    render(<MesoSourceWeekStep {...makeProps({ mesocycles: [stopped, SOURCES[1]!] })} />);

    expect(screen.getByText('Upper/Lower (Stopped)')).toBeTruthy();
    expect(screen.getByText('1 Sep – 7 Oct')).toBeTruthy();
  });

  // DoD: a deload week can't be chosen and the screen explains why. It is not on the list at all
  // now, so the explanation is this line under the tiles (08.8, 23.09.2026).
  test('DoD: says why deload weeks are not among the options', () => {
    render(<MesoSourceWeekStep {...makeProps()} />);

    expect(screen.getByText(SOURCE_WEEK_HINT)).toBeTruthy();
  });

  // DoD: a week with nothing completed is selectable like the rest.
  test('DoD: an untrained week can be picked', () => {
    const onChangeWeekNumber = jest.fn();
    render(
      <MesoSourceWeekStep
        {...makeProps({
          weeks: [
            { weekNumber: 5, days: ['skipped', 'skipped', 'skipped'] },
            { weekNumber: 6, days: ['completed', 'completed', 'completed'] },
          ],
          selectedWeekNumber: 6,
          onChangeWeekNumber,
        })}
      />,
    );

    fireEvent.press(screen.getByRole('radio', { name: 'Week 5' }));

    expect(onChangeWeekNumber).toHaveBeenCalledWith(5);
  });

  test('picking another block reports its id', () => {
    const onChangeMesoId = jest.fn();
    render(<MesoSourceWeekStep {...makeProps({ onChangeMesoId })} />);

    fireEvent.press(screen.getByRole('button', { name: 'Cycle' }));
    fireEvent.press(screen.getByRole('button', { name: 'Push/Pull' }));

    expect(onChangeMesoId).toHaveBeenCalledWith('meso-1');
  });

  test('holds the weeks back until they are known', () => {
    render(<MesoSourceWeekStep {...makeProps({ weeks: undefined })} />);

    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Cycle' })).toBeTruthy();
  });

  test('explains a block with no week to copy instead of an empty list', () => {
    render(<MesoSourceWeekStep {...makeProps({ weeks: [], selectedWeekNumber: undefined })} />);

    expect(screen.getByText(NO_SOURCE_WEEKS_HINT)).toBeTruthy();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    // The other blocks are still reachable — it is an explanation, not a dead end.
    expect(screen.getByRole('button', { name: 'Cycle' })).toBeTruthy();
  });

  // 08.8, "Чего на этом шаге нет": the source week gives structure only, so nothing here may
  // suggest that picking a different one moves week 1's numbers.
  test('says nothing about RIR, weight or reps', () => {
    render(<MesoSourceWeekStep {...makeProps()} />);

    expect(screen.queryByText(/RIR/i)).toBeNull();
    expect(screen.queryByText(/\bkg\b/i)).toBeNull();
    expect(screen.queryByText(/reps/i)).toBeNull();
  });
});
