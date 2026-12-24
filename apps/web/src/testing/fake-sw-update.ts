import type { UnrecoverableStateEvent, VersionEvent } from '@angular/service-worker'
import { Subject } from 'rxjs'
import { vi } from 'vitest'

/** `SwUpdate` as a spec moves it: builds arrive when the spec says so. */
export class FakeSwUpdate {
  readonly isEnabled: boolean = true
  readonly versionUpdates = new Subject<VersionEvent>()
  readonly unrecoverable = new Subject<UnrecoverableStateEvent>()
  readonly checkForUpdate = vi.fn(async () => false)
  readonly activateUpdate = vi.fn(async () => false)

  /** A newer build was downloaded. */
  ready(hash: string): void {
    this.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'the build in use' },
      latestVersion: { hash },
    })
  }

  breakDown(): void {
    this.unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'a file is gone' })
  }
}
