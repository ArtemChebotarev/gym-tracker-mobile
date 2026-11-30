// The App Store rating prompt — GT-245 (11 · Promotion & Launch). Asked once a week of training is
// behind the user, at most three times ever, and then only in a newer version 120 days on. The
// request is counted when the app makes it: whether the system then shows its dialog, and what the
// user does with it, neither store tells.

import type { Session } from '@domain/execution';
import { afterReviewRequest, isWeekCompleted, mayRequestReview } from '@domain/storeReviewRules';
import { nowAsUtcIso } from '@domain/time';
import type { SessionRepository } from '@repositories/session';
import type { SettingsRepository } from '@repositories/settings';

export type StoreReviewDeps = {
  sessionRepo: SessionRepository;
  settingsRepo: SettingsRepository;
};

/**
 * Whether to ask for a rating now that `closed` has been finished or skipped — and if so, records
 * the request before answering `true`, so a second call for the same week answers `false`. The
 * caller then asks the system; nothing is written when the answer is `false`.
 */
export async function claimReviewPrompt(
  closed: Pick<Session, 'mesoId' | 'weekNumber'>,
  appVersion: string,
  deps: StoreReviewDeps,
  now: string = nowAsUtcIso(),
): Promise<boolean> {
  const week = await deps.sessionRepo.listByMesoIdAndWeekNumber(closed.mesoId, closed.weekNumber);
  if (!isWeekCompleted(week)) {
    return false;
  }
  const settings = await deps.settingsRepo.read();
  if (!mayRequestReview(settings.reviewPrompt, now, appVersion)) {
    return false;
  }
  await deps.settingsRepo.write({
    ...settings,
    reviewPrompt: afterReviewRequest(settings.reviewPrompt, now, appVersion),
  });
  return true;
}
