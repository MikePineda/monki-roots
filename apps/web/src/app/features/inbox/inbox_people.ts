import { computed, inject } from '@angular/core'
import { lastValue } from '../../core/last_value'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { PERSON_PATH, treePath } from '../../domain/address/tree_path'
import type { NestedPhrase } from '../../domain/phrase'
import { namelessKey } from '../../domain/tree/nameless_key'
import { personFaces } from '../../layouts/people/person_faces'

/** What the tree is asked for at once; nobody reads a list that names more. */
const MOST_ASKED = 1000
/** For somebody the tree has not answered about yet. */
const NOT_YET = '…'

/**
 * The people of the tree that the rows of the inbox speak of, by their ids. The server knows
 * ids only, and whom one means is asked of the tree on this device. Somebody may have left
 * the tree with a later import: that is said, and there is no way to their page.
 */
export function inboxPeople(ids: () => readonly string[]) {
  const store = inject(TreeStore)
  const texts = inject(PhraseTexts)
  const faces = personFaces()
  const asked = computed(() => [...new Set(ids())].slice(0, MOST_ASKED), {
    equal: (one, other) => one.join('\n') === other.join('\n'),
  })
  const answer = store.persons(() => (asked().length === 0 ? undefined : asked()))
  const last = lastValue(answer)
  const byId = computed(() => new Map((last() ?? []).map((person) => [person.id, person])))
  const isGone = (id: string) => answer.hasValue() && asked().includes(id) && !byId().has(id)
  const root = store.viewerNames()

  return {
    /** A name inside a sentence, where somebody without one is "un familiar vivo". */
    named(id: string): string | NestedPhrase {
      const person = byId().get(id)
      if (person === undefined) {
        return isGone(id) ? { key: 'inbox.somebodyGone', params: {} } : NOT_YET
      }
      return person.name.trim() || { key: namelessKey(person), params: {} }
    },
    isInTree: (id: string) => byId().has(id),
    /** Whoever the tree was made for, from whom its two sides are told. */
    root: computed((): string | NestedPhrase => {
      const person = root.hasValue() ? root.value().root : undefined
      if (person === undefined) return NOT_YET
      return person.name.trim() || { key: namelessKey(person), params: {} }
    }),
    /** For a heading or a row of their own: name, face and page. */
    shown(id: string) {
      const person = byId().get(id)
      if (person === undefined) {
        const name = isGone(id) ? texts.key('inbox.personGone') : NOT_YET
        return { id, name, face: { missing: true }, path: null }
      }
      const path = `${treePath(store.slug() ?? '')}/${PERSON_PATH}/${encodeURIComponent(id)}`
      return { id, name: faces.nameOf(person), face: faces.faceOf(person), path }
    },
  }
}
