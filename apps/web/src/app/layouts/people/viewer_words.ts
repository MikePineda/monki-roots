import { computed, inject, type Signal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { monogram } from '../../domain/fan/short_name'
import { descendantSteps } from '../../domain/tree/descendant_viewer'
import { namelessKey } from '../../domain/tree/nameless_key'
import type { PersonRef } from '../../domain/tree/person_ref'
import type { WhoLooks } from '../../domain/tree/viewer_choice'
import type { Face } from '../../shared/ui/face/face'
import { ancestorNames } from './ancestor_names'

/** Who looks at the tree, in the words that every place that says it shares. */
export interface ViewerWords {
  kind: WhoLooks
  /** `null` for whoever has no face in the tree: somebody it does not have, or its hidden names. */
  face: Face | null
  /**
   * The name of whoever looks or is looked as; the sentence that stands for somebody the
   * tree does not have ("Hijo o hija de …"); for whoever only looks, the name of whom it is drawn from.
   */
  name: string
  /** The first name, where the tree shows it: empty otherwise. */
  givenName: string
  /** How far below the tree somebody it does not have is: 1 for a child. `null` for the others. */
  steps: 1 | 2 | 3 | null
}

/**
 * `null` until the tree has answered for the viewer of now: a name is never shown under
 * the words of whoever looked before.
 */
export function viewerWords(): Signal<ViewerWords | null> {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  const names = lastValue(store.viewerNames())
  const nameOf = (person: PersonRef) => person.name.trim() || texts.key(namelessKey(person))
  const faceOf = (person: PersonRef): Face | null => {
    const initials = monogram(person.name)
    return initials === '' ? null : { initials }
  }
  return computed(() => {
    const [kind, told, outside] = [store.whoLooks(), names(), store.descendantViewer()]
    if (kind === null || told === undefined || told.viewer.id !== store.viewer()) return null
    if (kind === 'watching') {
      return { kind, face: null, name: nameOf(told.viewer), givenName: '', steps: null }
    }
    if (kind === 'outside') {
      if (outside === null) return null
      const steps = descendantSteps(outside)
      const whose = ancestorNames(told.ancestors, texts) ?? ''
      const name = texts.key(`topLine.outside.${steps}`, { names: whose })
      return { kind, face: null, name, givenName: '', steps }
    }
    const { viewer, viewerGivenName } = told
    return {
      ...{ kind, face: faceOf(viewer), name: nameOf(viewer) },
      ...{ givenName: viewerGivenName.trim(), steps: null },
    }
  })
}
