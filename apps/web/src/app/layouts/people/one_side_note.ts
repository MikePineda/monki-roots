import { computed, inject, type Signal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { ancestorNames } from './ancestor_names'

export interface OneSideNote {
  /** The side that is not here, which is the empty half of a drawing. */
  missing: 'mother' | 'father'
  /** Whose family the tree has and which side it does not, the same sentence as on Inicio. */
  text: string
}

/**
 * For a viewer the tree does not have: it holds the family of whom they descend from, one
 * person or a couple, and nothing of the rest of theirs. A page of a drawing says it in the
 * place of its lead, where the empty half would otherwise look like something is missing:
 * nothing is, and nobody is asked to fill it. `null` for a child of two persons of the tree,
 * who has both of their sides here, and for anybody of the tree.
 */
export function oneSideNote(): Signal<OneSideNote | null> {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  const viewer = lastValue(store.viewerNames())
  return computed(() => {
    const descends = store.descendantViewer()
    if (descends === null) return null
    const ancestors = viewer()?.ancestors ?? []
    if (descends.line.length === 1 && ancestors.length === 2) return null
    const names = ancestorNames(ancestors, texts)
    if (names === null) return null
    const missing = descends.line[0] === 'mother' ? 'father' : 'mother'
    return { missing, text: texts.key(`cover.oneSide.${missing}`, { names }) }
  })
}
