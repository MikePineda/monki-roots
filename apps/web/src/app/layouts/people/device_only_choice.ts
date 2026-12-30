import { inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import type { RelatedPerson } from '../../domain/tree/related_person'
import type { ChosenPerson } from './chosen_person'

/**
 * The same as `chosenPerson` for whoever exists on this device only: whoever looks, or a
 * relative between them and the tree. The tree has no record of them to be asked for, so
 * there is what they are and nothing else.
 */
export function deviceOnlyChoice(): (person: RelatedPerson) => ChosenPerson {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  return (person) => {
    const name = person.name.trim() || texts.key(namePlaceholderKey(person))
    const isViewer = person.id === store.viewer()
    return {
      ...{ id: person.id, name, givenName: name, legendary: false, lines: [], detail: '' },
      face: isViewer ? { initials: texts.key('fan.you'), you: true } : { missing: true },
      relation: texts.say(
        kinshipSentence(person.kinship, { grandparent: null, legendary: false }, texts.language())
      ),
      groups: [],
    }
  }
}
