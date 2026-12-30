import { computed, effect, inject, untracked, type Signal } from '@angular/core'
import { TranslocoService, translateObjectSignal } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { LanguageService } from '../../core/i18n/language.service'
import { BranchMemory } from '../../core/navigation/branch_memory'
import type { GrandparentReach } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { grandparentWord } from '../../domain/tree/grandparent_word'

/**
 * The four grandparents as something to choose from, and the one whose line is
 * on screen: the one asked for, else the one chosen on a page before, else the one who
 * reaches farthest. What an address asks for is remembered for the next page.
 */
export function grandparentChoice(
  reach: Signal<GrandparentReach[] | undefined>,
  asked: Signal<GrandparentBranch | null>
) {
  const language = inject(LanguageService).language
  const transloco = inject(TranslocoService)
  const relations = translateObjectSignal('cover.grandparent')
  const memory = inject(BranchMemory)
  effect(() => {
    const branch = asked()
    if (branch !== null) untracked(() => memory.remember(branch))
  })

  /** All four, always: one nobody knows is named by the relation and cannot be chosen. */
  const options = computed(() => {
    // Read first: it changes when the texts of another language are ready.
    const names = relations()
    const known = reach()
    return (
      known &&
      GRANDPARENTS.map((branch) => {
        const grandparent = known.find((one) => one.branch === branch)
        return {
          value: branch,
          label:
            grandparent?.givenName ||
            String(names[grandparentWord(branch, grandparent?.gender ?? 'unknown')]),
          branch: GRANDPARENT_SLOTS[branch],
          detail: grandparent
            ? transloco.translate('thread.generationsShort', {
                count: numberText(grandparent.generations, language()),
              })
            : transloco.translate('thread.unknown'),
          disabled: grandparent === undefined,
        }
      })
    )
  })

  /** `null` when none is known. */
  const chosen = computed(() => {
    const known = reach() ?? []
    const farthest = Math.max(...known.map(({ generations }) => generations))
    const wanted = asked() ?? memory.branch()
    const grandparent =
      known.find(({ branch }) => branch === wanted) ??
      known.find(({ generations }) => generations === farthest)
    if (grandparent === undefined) return null
    const { branch, givenName, gender, generations } = grandparent
    const name = givenName || String(relations()[grandparentWord(branch, gender)])
    return {
      ...{ branch, name, slot: GRANDPARENT_SLOTS[branch] },
      /** "Por Yortu: 76 generaciones", for the pill of a phone. */
      summary: transloco.translate(pluralKey('thread.branch', generations, language()), {
        ...{ name, count: numberText(generations, language()) },
      }),
    }
  })
  return { options, chosen }
}
