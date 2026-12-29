import { computed, inject, linkedSignal, type Signal } from '@angular/core'
import { TreeStore } from '../../core/tree/tree.store'
import type { RelatedPerson } from '../../core/tree/tree_view_models'

/** The closest ones that are asked for; whoever wants another one types more letters. */
export const PERSONS_FOUND = 30
const SIMILAR_SURNAMES = 4

/** What the tree answered to a text. */
export interface SearchAnswer {
  text: string
  /** The closest first, `PERSONS_FOUND` at most. */
  persons: RelatedPerson[]
  hasMore: boolean
}

/**
 * The persons with a text in their names. The last answer stays, with the text it is for,
 * until the next one is here; `similar` are the closest surnames when nobody was found.
 */
export function searchAnswer(asked: Signal<string>) {
  const store = inject(TreeStore)
  const results = store.search(asked, PERSONS_FOUND + 1)
  const answer = linkedSignal<
    { text: string; persons: RelatedPerson[] } | undefined,
    { text: string; persons: RelatedPerson[] } | undefined
  >({
    source: () => (results.hasValue() ? { text: asked(), persons: results.value() } : undefined),
    computation: (next, previous) => next ?? previous?.value,
  })
  const found = computed<SearchAnswer | undefined>(() => {
    const last = answer()
    return (
      last && {
        text: last.text,
        persons: last.persons.slice(0, PERSONS_FOUND),
        hasMore: last.persons.length > PERSONS_FOUND,
      }
    )
  })
  const similar = store.similarSurnames(() => {
    const last = found()
    return last?.persons.length === 0 ? last.text : ''
  }, SIMILAR_SURNAMES)
  return { results, found, similar }
}
