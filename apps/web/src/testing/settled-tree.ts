import type { ComponentFixture } from '@angular/core/testing'
import { FakeTreeWorker } from './fake-tree-worker'

/** The worker of the open tree has answered everything it was asked so far. */
export const answeredQuestions = () =>
  vi.waitFor(() => expect(FakeTreeWorker.started.at(-1)?.isIdle, 'idle worker').toBe(true))

/**
 * For what must not appear: every question of the page is answered and drawn, also those
 * that an answer led to. A fixed pause is too short for that on a slow machine, and then a
 * test of something absent passes before it could be there.
 */
export const settledTree = (fixture: ComponentFixture<unknown>) =>
  vi.waitFor(async () => {
    await fixture.whenStable()
    expect(FakeTreeWorker.started.at(-1)?.isIdle, 'idle worker').toBe(true)
  })
