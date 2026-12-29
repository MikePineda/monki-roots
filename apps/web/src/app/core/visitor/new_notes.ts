import { Injectable, computed, effect, inject, untracked } from '@angular/core'
import { CLOCK } from '../clock'
import { onComeBack } from '../navigation/come_back'
import { TreeGate } from '../tree/tree_gate'
import { KeeperInbox } from './keeper_inbox'

/** Somebody who goes back and forth between two apps does not ask the server each time. */
export const SHORTEST_COUNT_MS = 60_000

/**
 * How many notes wait for whoever keeps the tree on screen, for the pages that say so. They
 * are counted when the browser is found to keep it and when somebody comes back to the app.
 * For a guest nothing is asked and there is no count. A count that fails says nothing: the
 * one before it stays.
 */
@Injectable({ providedIn: 'root' })
export class NewNotes {
  private readonly gate = inject(TreeGate)
  private readonly inbox = inject(KeeperInbox)
  private readonly clock = inject(CLOCK)
  private countedAt = 0

  /** `null` for a guest and before the first count. */
  readonly count = computed(() => {
    const slug = this.gate.keeperOf()
    return slug === null ? null : this.inbox.newNotes(slug)
  })

  constructor() {
    effect(() => {
      const slug = this.gate.keeperOf()
      if (slug === null) return
      // Closed and opened again is another visit, also when both are its keeper's.
      this.gate.timesClosed(slug)
      untracked(() => this.recount())
    })
    onComeBack(() => {
      if (this.clock().getTime() - this.countedAt >= SHORTEST_COUNT_MS) this.recount()
    })
  }

  recount(): void {
    const slug = this.gate.keeperOf()
    if (slug === null) return
    this.countedAt = this.clock().getTime()
    void this.inbox.countNew(slug)
  }
}
