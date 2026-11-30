# D-06 · Anonymous telemetry reaches PostHog

Priority: P1 · Spec: 11 · Where: Phone (TestFlight)

Only a TestFlight or App Store build sends events: it is the one build that carries the PostHog
key. A simulator or `ios:device` build sends nothing, so this can't run there. Run it alongside
D-02, on real use — no test cycle is created on the phone for it.

Precondition: the TestFlight build of the release installed; the app not opened for at least
30 minutes; a real workout planned for today. Access to the PostHog project's live events.

## Steps

1. Open the app.
2. Do the workout as usual. Between sets let the screen lock, at least a few times.
3. Finish the workout.
4. In PostHog, open the live events of the last hour for this device.
5. Whenever a real cycle starts, is created, finishes or is stopped during the release's life,
   look for its events the same way.

## Expect

- Step 1: one `app_opened`.
- Step 2: no further `app_opened` — a locked screen between sets is not an opening (it takes
  30 minutes away).
- Step 3: one `workout_completed`, with `week_number` and `is_deload` of the day just finished,
  and its `type`.
- Step 5: `cycle_created` and `cycle_started` with the cycle's `source` (`template`, `scratch` or `copyWeek`);
  `cycle_completed` with `outcome` completed or abandoned and the cycle's `weeks`.
- No event carries a name, an exercise, a weight or anything else typed in the app.
