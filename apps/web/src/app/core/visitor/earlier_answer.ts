import { Injectable, effect, inject, untracked } from '@angular/core'
import type { VisitorIdentity } from '@monkiroots/shared'
import { TreeGate } from '../tree/tree_gate'
import { TreeStore } from '../tree/tree.store'
import { VisitorAnswers } from './visitor_answers'

/**
 * Until 2026-12-30 a guest with another relation was kept as "not now", and the person they
 * named was in their answer only. Such a device takes the person from there, once: from the
 * answer that still waits on it, or from the one the server has. Without a connection it
 * stays with the root until a later visit. Nobody is asked anything again.
 */
@Injectable({ providedIn: 'root' })
export class EarlierAnswer {
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly answers = inject(VisitorAnswers)

  constructor() {
    effect(() => {
      const slug = this.store.slug()
      if (slug === null || !this.gate.isGuest() || !this.store.saidNotNow()) return
      untracked(() => void this.takeUp(slug))
    })
  }

  private async takeUp(slug: string): Promise<void> {
    const identity = this.answers.waiting(slug)?.identity ?? (await this.told(slug))
    // Meanwhile they may have answered again, or gone to another tree.
    if (identity?.kind !== 'other' || this.store.slug() !== slug || !this.store.saidNotNow()) return
    this.store.chooseBeside(identity.personId)
  }

  private async told(slug: string): Promise<VisitorIdentity | null> {
    const own = await this.answers.own(slug)
    return own.kind === 'own' ? (own.visitor?.identity ?? null) : null
  }
}
