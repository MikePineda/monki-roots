import { computed, inject, type Signal } from '@angular/core'
import { TranslocoService, translateObjectSignal } from '@jsverse/transloco'
import type { GrandparentBranch } from '@monkiroots/shared'
import { LanguageService } from '../../core/i18n/language.service'
import type { GrandparentReach } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { GRANDPARENT_SLOTS, GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { branchWord } from '../../domain/tree/branch_words'
import { TreeStore } from '../../core/tree/tree.store'

/**
 * The four grandparents as something to choose from, and the one whose line is
 * on screen: the one asked for, else the one who reaches farthest.
 */
export function grandparentChoice(
  reach: Signal<GrandparentReach[] | undefined>,
  asked: Signal<GrandparentBranch | null>
) {
  const language = inject(LanguageService).language
  const transloco = inject(TranslocoService)
  const relations = translateObjectSignal('cover.grandparent')
  const store = inject(TreeStore)
  /** By the relation, and by no side that nobody named. */
  const relation = (branch: GrandparentBranch) =>
    String(relations()[branchWord(branch, store.viewerSides())])

  /** All four, always: one nobody knows is named by the relation and cannot be chosen. */
  const options = computed(() => {
    // Read first: it changes when the texts of another language are ready.
    relations()
    const known = reach()
    return (
      known &&
      GRANDPARENTS.map((branch) => {
        const grandparent = known.find((one) => one.branch === branch)
        return {
          value: branch,
          label: grandparent?.givenName || relation(branch),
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
    const grandparent =
      known.find(({ branch }) => branch === asked()) ??
      known.find(({ generations }) => generations === farthest)
    if (grandparent === undefined) return null
    const { branch, givenName } = grandparent
    return {
      branch,
      slot: GRANDPARENT_SLOTS[branch],
      name: givenName || relation(branch),
    }
  })
  return { options, chosen }
}
