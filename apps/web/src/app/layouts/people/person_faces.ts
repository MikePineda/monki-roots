import { inject } from '@angular/core'
import type { PathGrandparent } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import type { KinshipView } from '../../core/tree/tree_view_models'
import { monogram } from '../../domain/fan/short_name'
import { uniqueGrandparent } from '../../domain/fan/unique_grandparent'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import { grandparentWord } from '../../domain/tree/grandparent_word'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'
import type { PersonBrief } from '../../domain/tree/person_brief'
import type { BranchRef, BranchSlot } from '../../shared/ui/branch/branch'
import type { Face } from '../../shared/ui/face/face'

type Named = Pick<PersonBrief, 'id' | 'name' | 'living'>

/**
 * How a person of the tree is shown in few signs, the same everywhere: the name or what
 * stands for it, the face and the branch. It needs the `PhraseTexts` of whoever asks.
 */
export function personFaces() {
  const store = inject(TreeStore)
  const portraits = inject(PortraitStore)
  const texts = inject(PhraseTexts)

  const nameOf = (person: Named) => person.name.trim() || texts.key(namePlaceholderKey(person))
  const branchRef = (
    grandparent: Pick<PathGrandparent, 'branch' | 'gender'> | null
  ): BranchRef | undefined =>
    grandparent === null
      ? undefined
      : {
          slot: GRANDPARENT_SLOTS[grandparent.branch],
          name: texts.key(
            `cover.grandparent.${grandparentWord(grandparent.branch, grandparent.gender)}`
          ),
        }
  return {
    nameOf,
    /** The first given name, which is the whole name of whoever has one word. */
    shortNameOf: (person: Named) => person.name.trim().split(/\s+/)[0] || nameOf(person),
    faceOf: (person: Pick<PersonBrief, 'id' | 'name'>, branch?: BranchSlot): Face => ({
      portrait: portraits.of(person.id),
      initials: monogram(person.name),
      missing: deviceOnlyKind(person.id) === 'between',
      you: person.id === store.you(),
      ...(branch && { branch }),
    }),
    branchRef,
    /** The one grandparent they descend with; none for whoever has several or none. */
    branchOf: (kinship: KinshipView | undefined): Pick<BranchRef, 'slot'> | undefined => {
      const branch = kinship === undefined ? null : uniqueGrandparent(kinship.value)
      return branch === null ? undefined : { slot: GRANDPARENT_SLOTS[branch] }
    },
  }
}
