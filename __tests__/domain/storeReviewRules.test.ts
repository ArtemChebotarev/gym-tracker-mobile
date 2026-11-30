import type { SessionStatus } from '@domain/execution';
import { NO_REVIEW_PROMPT, type ReviewPromptState } from '@domain/storeReview';
import { afterReviewRequest, isWeekCompleted, mayRequestReview } from '@domain/storeReviewRules';

const week = (...statuses: SessionStatus[]) => statuses.map((status) => ({ status }));

const ASKED: ReviewPromptState = {
  count: 1,
  lastAt: '2026-01-01T10:00:00.000Z',
  lastVersion: '1.1.0',
};

describe('isWeekCompleted', () => {
  test('a week with every day final and one trained is complete', () => {
    expect(isWeekCompleted(week('completed', 'skipped', 'completed'))).toBe(true);
  });

  test('a day still to come leaves the week open', () => {
    expect(isWeekCompleted(week('completed', 'planned', 'completed'))).toBe(false);
    expect(isWeekCompleted(week('completed', 'in_progress'))).toBe(false);
  });

  test('a week skipped through is no moment to ask', () => {
    expect(isWeekCompleted(week('skipped', 'skipped', 'abandoned'))).toBe(false);
  });

  test('no sessions is no week', () => {
    expect(isWeekCompleted([])).toBe(false);
  });
});

describe('mayRequestReview', () => {
  test('the first time needs nothing more than the completed week', () => {
    expect(mayRequestReview(NO_REVIEW_PROMPT, '2026-01-01T10:00:00.000Z', '1.1.0')).toBe(true);
  });

  test('not again within 120 days, even in a newer version', () => {
    expect(mayRequestReview(ASKED, '2026-04-30T10:00:00.000Z', '1.2.0')).toBe(false);
  });

  test('not again in the same version, however long after', () => {
    expect(mayRequestReview(ASKED, '2027-01-01T10:00:00.000Z', '1.1.0')).toBe(false);
  });

  test('again 120 days later in a newer version', () => {
    expect(mayRequestReview(ASKED, '2026-05-01T10:00:00.000Z', '1.2.0')).toBe(true);
  });

  test('never after the third time', () => {
    expect(
      mayRequestReview({ ...ASKED, count: 3 }, '2030-01-01T10:00:00.000Z', '9.0.0'),
    ).toBe(false);
  });
});

describe('afterReviewRequest', () => {
  test('counts the request and stamps when and in which version', () => {
    expect(afterReviewRequest(ASKED, '2026-06-01T10:00:00.000Z', '1.2.0')).toEqual({
      count: 2,
      lastAt: '2026-06-01T10:00:00.000Z',
      lastVersion: '1.2.0',
    });
  });
});
