import { inject } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeStore } from '../../core/tree/tree.store'
import { monogram } from '../../domain/fan/short_name'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import type { BranchSlot } from '../../shared/ui/branch/branch'
import type { Face } from '../../shared/ui/face/face'

/**
 * The face before a name in the lists of people: the portrait, the initials, "Tú" for a
 * viewer the tree has no name of, and the empty ring for a relative who is not in it.
 */
export function rowFace(): (person: { id: string; name: string }, branch?: BranchSlot) => Face {
  const store = inject(TreeStore)
  const portraits = inject(PortraitStore)
  const texts = inject(PhraseTexts)
  return ({ id, name }, branch) => {
    const kind = deviceOnlyKind(id)
    return {
      portrait: portraits.of(id),
      initials: kind === 'viewer' ? texts.key('person.you') : monogram(name),
      missing: kind === 'between',
      you: id === store.viewer(),
      ...(branch && { branch }),
    }
  }
}
