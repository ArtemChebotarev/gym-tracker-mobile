// Pure helpers behind components/MesoSourceWeekStep.tsx — see the code-style skill and
// 08.8 · Редактор мезоцикла — Flow C, "Шаг S — Source week".

import type { DayMarkLook } from '@design/components/DayMarks';
import type { DropdownOption } from '@design/components/Dropdown';
import { formatAbsoluteDate } from '@design/formatDate';
import type { Mesocycle } from '@domain/mesocycle';
import type { SourceWeekOption } from '@domain/sourceWeek';

import { mesoGridCellLook } from './MesoGridLogic';

/**
 * The line under the week tiles. It carries the one rule this step doesn't show — that a deload
 * week is never among the options — because the alternative was a row that sits there greyed out
 * explaining itself (08.8, "Поведение"; decided 23.09.2026). It also says the field is already
 * answered, which is the point of the defaults: the ordinary way through this step is one tap on
 * Continue.
 */
export const SOURCE_WEEK_HINT =
  "Defaults to your last working week — deload weeks aren't included. Change it if this isn't the one.";

/**
 * What the step says instead of its fields when the chosen block has no week to copy. Reachable
 * only through a block that was stopped during its first week — every other finished block has at
 * least one working week with sessions behind it — so it is an explanation, not a dead end: the
 * other blocks are still in the dropdown above it.
 */
export const NO_SOURCE_WEEKS_HINT =
  'This cycle has no week to copy.';

/**
 * Options for the mesocycle dropdown, in the order given — newest-finished first (08.3's own). A
 * block that was stopped says so in its name, `Push/Pull (Stopped)`: it is the one fact about the
 * whole block that changes which week is worth copying (GT-230).
 */
export function toMesocycleOptions(mesocycles: readonly Mesocycle[]): DropdownOption[] {
  return mesocycles.map((mesocycle) => ({
    value: mesocycle.id,
    label: mesocycle.status === 'abandoned' ? `${mesocycle.name} (Stopped)` : mesocycle.name,
  }));
}

/**
 * The line under the Cycle field: when the block ran, `1 Sep – 7 Oct` — from Start to its end,
 * finished or stopped. Years appear only when the two dates fall in different ones. `undefined`
 * when either date is missing, which a finished block never is.
 */
export function formatCyclePeriod(
  mesocycle: Pick<Mesocycle, 'startDate' | 'completedAt'>,
): string | undefined {
  if (mesocycle.startDate === undefined || mesocycle.completedAt === undefined) return undefined;
  const start = new Date(mesocycle.startDate);
  const end = new Date(mesocycle.completedAt);
  if (start.getFullYear() === end.getFullYear()) {
    return `${formatAbsoluteDate(start)} – ${formatAbsoluteDate(end)}`;
  }
  return `${formatAbsoluteDate(start)} ${start.getFullYear()} – ${formatAbsoluteDate(end)} ${end.getFullYear()}`;
}

/**
 * The weeks as the step lists them: the newest on top, where the default — the last working
 * week — sits without scrolling, and older ones below it (Artem, 30.11.2026, GT-230).
 */
export function weeksNewestFirst(weeks: readonly SourceWeekOption[]): SourceWeekOption[] {
  return [...weeks].reverse();
}

/** One mark per day of the week, in the overview grid's three looks (08.7). */
export function weekDayMarks(week: SourceWeekOption): DayMarkLook[] {
  return week.days.map((status) => mesoGridCellLook({ status }));
}

/**
 * The line beside a week's marks: `4 of 4 done` for a week trained in full, otherwise what
 * happened to the rest — `3 done · 1 skipped`, `1 done · 3 not reached`. Counted with the same
 * looks the marks draw, so the words and the squares never disagree.
 */
export function formatWeekSummary(week: SourceWeekOption): string {
  const marks = weekDayMarks(week);
  const done = marks.filter((look) => look === 'done').length;
  const skipped = marks.filter((look) => look === 'skip').length;
  const left = marks.length - done - skipped;
  if (skipped === 0 && left === 0) return `${done} of ${marks.length} done`;
  return [
    `${done} done`,
    ...(skipped > 0 ? [`${skipped} skipped`] : []),
    ...(left > 0 ? [`${left} not reached`] : []),
  ].join(' · ');
}

/**
 * Identifies a source selection, for telling "the user came back to this step and changed
 * something" from "they came back and pressed Continue again".
 *
 * The editor prefills its draft from the source week, which overwrites whatever was edited on
 * steps 1–2. Doing that on every Continue would throw away work for anyone who stepped back to
 * check which week they had picked; never doing it would leave a changed selection with no
 * effect. Comparing the selection with the one already copied in separates the two.
 */
export function sourceWeekKey(mesoId: string, weekNumber: number): string {
  return `${mesoId}:${weekNumber}`;
}
