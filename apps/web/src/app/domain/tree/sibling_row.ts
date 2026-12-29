import { kinshipLabel } from '@monkiroots/shared'
import type { Language } from '../language'
import type { Phrase } from '../phrase'
import type { SiblingView } from './person_sheet'
import { isSaidToLive } from './said_to_live'

/**
 * A sibling as a row of the page. Next to siblings with dates, any detail
 * would place a living one among them: they are named and said to be living,
 * also when the snapshot carries more.
 */
export function siblingRow(
  sibling: SiblingView,
  language: Language
): SiblingView & { remarks: Phrase[] } {
  const { living, half, gender } = sibling
  return {
    ...sibling,
    ...(living && { year: null, birth: null, death: null, birthPlace: null }),
    remarks: [
      ...(isSaidToLive(sibling) ? [{ key: 'person.alive', params: {} }] : []),
      ...(half
        ? [
            {
              key: 'person.halfSibling',
              params: { kinship: kinshipLabel({ kind: 'sibling', half }, gender, language) },
            },
          ]
        : []),
    ],
  }
}
