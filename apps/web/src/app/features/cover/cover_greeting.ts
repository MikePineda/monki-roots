import { computed, inject, type Resource, type Signal } from '@angular/core'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import type { TreeSummary } from '../../domain/tree/tree_summary'
import { ancestorNames } from '../../layouts/people/ancestor_names'
import { viewerWords } from '../../layouts/people/viewer_words'

export interface CoverGreeting {
  title: string
  /** `undefined` where the note takes its place. */
  lead?: string
  /** For somebody whose tree holds one side of their family: which one, and which it does not. */
  oneSide?: string
}

/**
 * How the first page receives whoever looks. By the first name for somebody of the tree, and
 * without one for somebody the tree does not have or whose name it hides. Whoever looks as
 * somebody else reads whose family it is, and whoever has not said who they are, the name of
 * the tree and from whom it is drawn: nobody is greeted by the name of another.
 */
export function coverGreeting(
  summary: Resource<TreeSummary | undefined>
): Signal<CoverGreeting | null> {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  const words = viewerWords()
  const names = store.viewerNames()

  const oneSide = () => {
    const viewer = store.descendantViewer()
    const ancestors = names.hasValue() ? names.value().ancestors : []
    // A child of two persons of the tree has both of their sides here.
    if (viewer === null || (viewer.line.length === 1 && ancestors.length === 2)) return null
    const whose = ancestorNames(ancestors, texts)
    const other = viewer.line[0] === 'mother' ? 'father' : 'mother'
    return whose && texts.key(`cover.oneSide.${other}`, { names: whose })
  }

  return computed(() => {
    const who = words()
    if (who === null || !summary.hasValue()) return null
    const { stats, treeName } = summary.value()
    const count = stats.distinctAncestors
    const lead = (whose: 'yours' | 'looking' | 'watching') => {
      const key = `cover.lead.${whose}`
      return texts.key(count === 0 ? `${key}.none` : pluralKey(key, count, texts.language()), {
        ...{ count: numberText(count, texts.language()), name: who.name },
      })
    }
    switch (who.kind) {
      case 'watching':
        return { title: treeName, lead: lead('watching') }
      case 'looking':
        return {
          title: texts.key('cover.familyOf', { name: who.givenName || who.name }),
          lead: lead('looking'),
        }
      case 'you':
        return {
          title: who.givenName
            ? texts.key('cover.hello.named', { name: who.givenName })
            : texts.key('cover.hello.unnamed'),
          lead: lead('yours'),
        }
      case 'outside': {
        const note = oneSide()
        const title = texts.key('cover.hello.unnamed')
        return note === null ? { title, lead: lead('yours') } : { title, oneSide: note }
      }
    }
  })
}
