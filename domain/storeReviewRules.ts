// When the app asks for a rating (GT-245) — pure, so every rule is tested without a store or a
// device: TestFlight never shows the system dialog, so these tests are where the timing is proved.

import type { Session } from '@domain/execution';
import { FINAL_SESSION_STATUSES } from '@domain/sessionLifecycle';
import {
  MAX_REVIEW_PROMPTS,
  REVIEW_PROMPT_INTERVAL_DAYS,
  type ReviewPromptState,
} from '@domain/storeReview';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Whether the day just closed finished its week: every session of that week is final, and at least
 * one of them was trained — a week skipped through is not a moment to ask how the app is going.
 * `weekSessions` are the sessions of the closed day's block and week, the closed one included.
 */
export function isWeekCompleted(weekSessions: readonly Pick<Session, 'status'>[]): boolean {
  return (
    weekSessions.length > 0 &&
    weekSessions.every((session) => FINAL_SESSION_STATUSES.includes(session.status)) &&
    weekSessions.some((session) => session.status === 'completed')
  );
}

/**
 * Whether the app may ask again, on top of the system's own limit: never more than
 * {@link MAX_REVIEW_PROMPTS} times, and after the first, only in a newer app version and at least
 * {@link REVIEW_PROMPT_INTERVAL_DAYS} days later. The first time is free — the completed week that
 * calls this is the bar.
 */
export function mayRequestReview(
  state: ReviewPromptState,
  now: string,
  appVersion: string,
): boolean {
  if (state.count >= MAX_REVIEW_PROMPTS) {
    return false;
  }
  if (state.count === 0 || state.lastAt === undefined) {
    return true;
  }
  const daysSince = (Date.parse(now) - Date.parse(state.lastAt)) / DAY_MS;
  return daysSince >= REVIEW_PROMPT_INTERVAL_DAYS && appVersion !== state.lastVersion;
}

/** The state after asking at `now` in `appVersion`. */
export function afterReviewRequest(
  state: ReviewPromptState,
  now: string,
  appVersion: string,
): ReviewPromptState {
  return { count: state.count + 1, lastAt: now, lastVersion: appVersion };
}
