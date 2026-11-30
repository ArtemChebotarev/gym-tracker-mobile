// Asks the system for the App Store rating dialog after a completed week (GT-245), through the
// usecase layer that decides whether it is time. The system has the last word: TestFlight never
// shows the dialog, iOS shows it at most three times a year, and a user may have turned it off —
// a request it drops is silent, and none of that is visible here.

import { useMutation } from '@tanstack/react-query';
import * as Application from 'expo-application';
import * as StoreReview from 'expo-store-review';

import type { Session } from '@domain/execution';
import { claimReviewPrompt } from '@usecases/storeReview';

import { useRepositories } from './repositories';

/** Lets the Finish popup close before the system dialog comes up over the screen under it. */
const AFTER_POPUP_DELAY_MS = 600;

async function requestIfDue(
  closed: Pick<Session, 'mesoId' | 'weekNumber'>,
  deps: Parameters<typeof claimReviewPrompt>[2],
): Promise<void> {
  const appVersion = Application.nativeApplicationVersion;
  // No store to rate in (web, an emulator without Play): nothing is counted either.
  if (appVersion === null || !(await StoreReview.isAvailableAsync())) {
    return;
  }
  if (await claimReviewPrompt(closed, appVersion, deps)) {
    await new Promise((resolve) => setTimeout(resolve, AFTER_POPUP_DELAY_MS));
    await StoreReview.requestReview();
  }
}

/** `mutate(closedSession)` once the Finish popup of a closed day is dismissed. */
export function useStoreReviewPrompt() {
  const { sessionRepo, settingsRepo } = useRepositories();

  return useMutation({
    meta: { operation: 'requestStoreReview' },
    mutationFn: (closed: Pick<Session, 'mesoId' | 'weekNumber'>) =>
      requestIfDue(closed, { sessionRepo, settingsRepo }),
  });
}
