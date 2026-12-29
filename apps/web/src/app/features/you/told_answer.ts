import { Injectable, computed, inject, resource } from '@angular/core'
import type { VisitorAnswer, VisitorRecord } from '@monkiroots/shared'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { VisitorAnswers } from '../../core/visitor/visitor_answers'

export interface ToldAnswer {
  /** As they typed it; `null` when they typed none. */
  name: string | null
  /** Their own words about another relation. */
  note: string | null
  /** Whoever keeps the tree has it. Until then it waits on this device. */
  hasArrived: boolean
}

/**
 * What somebody who came in by a link said about themselves, for their page: the answer
 * that waits here, which is the later one, or the one the server has. Whoever keeps the
 * tree says nothing about themselves, and nothing is asked for them.
 */
@Injectable()
export class ToldAnswerSource {
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly answers = inject(VisitorAnswers)

  private readonly own = resource({
    params: () => (this.gate.isGuest() ? (this.store.slug() ?? undefined) : undefined),
    loader: ({ params: slug }) => this.answers.own(slug),
  })

  readonly told = computed<ToldAnswer | null>(() => {
    const own = this.own.hasValue() ? this.own.value() : undefined
    if (own?.kind !== 'own') return null
    if (own.waiting !== null) return told(own.waiting, false)
    return own.visitor === null ? null : told(own.visitor, true)
  })
}

function told({ name, identity }: VisitorAnswer | VisitorRecord, hasArrived: boolean): ToldAnswer {
  return { name, note: identity.kind === 'other' ? identity.note : null, hasArrived }
}
