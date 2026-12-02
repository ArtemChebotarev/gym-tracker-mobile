# R-22 · Last workout → Finish cycle

Priority: P0 · Spec: 04, 08.3, 08.7 · Where: Simulator

Precondition: cycle A active, every workout done except Week 4 Day 2.

## Steps

1. Open Week 4 Day 2, log and finish it.
2. In the summary tap "Finish cycle", then "Cancel" in the confirmation.
3. Still on Week 4 Day 2, tap "Finish cycle" at the bottom of the list, then confirm.
4. Tap "Plan a new cycle", then close the sheet with a swipe down.
5. Open the Cycles tab.
6. Tap the Workout tab.

## Expect

- Step 1: the summary is the cycle-done variant — 4 weeks, the workouts done out of 8 (a skipped day doesn't count: 7 of 8 in the chain) — with "Finish cycle"
  instead of "Next workout".
- Step 2: a confirmation with "Cancel" and a confirm button. After Cancel the cycle is still
  active: it does not finish by itself. The summary is gone, the screen is still Week 4 Day 2.
- Step 3: the screen stays on Week 4 Day 2. The date line ends in an accent "Cycle finished"
  chip instead of the ✓. The list scrolls down by itself to two buttons in place of "Finish
  cycle": grey "Plan a new cycle" on top, green "Copy current cycle" under it. There is no ⊞ or ⋯
  in the header.
- Step 4: the "New cycle" sheet — From template, From scratch, Copy a cycle, all three enabled.
- Step 5: cycle A is in the completed section with its length and dates; there is no active
  section.
- Step 6: the Workout tab lets go of the day and shows the planned-cycle empty state while
  "Scratch test" from R-04 is planned, otherwise the first-or-next-cycle one.
