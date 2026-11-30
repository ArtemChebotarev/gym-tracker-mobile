import type { SessionStatus } from '@domain/execution';
import { createSqliteRepositories } from '@storage/sqlite/repositories';
import { claimReviewPrompt } from '@usecases/storeReview';

import { makeMesocycle, makeSession } from '../contracts/fixtures';
import { withTestDatabase } from '../fixtures/sqliteDatabase';

const db = withTestDatabase();

const NOW = '2026-11-30T10:00:00.000Z';
const CLOSED = { mesoId: 'meso-a', weekNumber: 1 };

/** Block `meso-a` with week 1's days in the given statuses. */
async function setUp(...statuses: SessionStatus[]) {
  const repositories = createSqliteRepositories(db());
  await repositories.mesocycleRepo.create(makeMesocycle());
  for (const [index, status] of statuses.entries()) {
    await repositories.sessionRepo.create(
      makeSession({ id: `session-${index + 1}`, dayNumber: index + 1, status }),
    );
  }
  const { sessionRepo, settingsRepo } = repositories;
  return { deps: { sessionRepo, settingsRepo }, settingsRepo };
}

describe('claimReviewPrompt', () => {
  test('the last day of the first week asks, and counts the request', async () => {
    const { deps, settingsRepo } = await setUp('completed', 'completed', 'completed');

    await expect(claimReviewPrompt(CLOSED, '1.1.0', deps, NOW)).resolves.toBe(true);

    expect((await settingsRepo.read()).reviewPrompt).toEqual({
      count: 1,
      lastAt: NOW,
      lastVersion: '1.1.0',
    });
  });

  test('the week closed again does not ask twice', async () => {
    const { deps } = await setUp('completed', 'completed');

    await claimReviewPrompt(CLOSED, '1.1.0', deps, NOW);

    await expect(claimReviewPrompt(CLOSED, '1.1.0', deps, NOW)).resolves.toBe(false);
  });

  test('a day finished mid-week asks nothing and writes nothing', async () => {
    const { deps, settingsRepo } = await setUp('completed', 'planned', 'planned');

    await expect(claimReviewPrompt(CLOSED, '1.1.0', deps, NOW)).resolves.toBe(false);

    expect((await settingsRepo.read()).reviewPrompt).toEqual({ count: 0 });
  });
});
