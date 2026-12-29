import type { VisitorIdentity, VisitorSide } from '@monkiroots/shared'
import type { NestedPhrase } from '../phrase'
import { isolatedText } from './isolated_text'

type Named = string | NestedPhrase

/** What a visitor said about themselves, as whoever keeps the tree reads it. */
export interface SaidPhrases {
  /** "Dice ser hijo o hija de Zorbel y de Mirvela." */
  sentence: NestedPhrase
  /** What else helps to place them, and whether somebody may be missing in the tree. */
  remarks: NestedPhrase[]
}

/**
 * Every answer as a sentence. "Dice" everywhere: the tree has checked none of it. Whoever
 * is not in the tree comes with the way they gave and what can be done about it, which is
 * never done here.
 */
export function saidPhrases(
  { identity, side }: { identity: VisitorIdentity; side: VisitorSide | null },
  nameOf: (personId: string) => Named,
  root: Named
): SaidPhrases {
  const missing = phrase('inbox.said.missing')
  switch (identity.kind) {
    case 'person':
      return {
        sentence: phrase('inbox.said.person', { name: nameOf(identity.personId) }),
        remarks: [phrase('inbox.said.present')],
      }
    case 'descendant': {
      const { ancestor, partner, through } = identity
      const names: Named =
        partner === null
          ? nameOf(ancestor)
          : phrase('viewer.both', { first: nameOf(ancestor), second: nameOf(partner) })
      // The last letter is the ancestor, whom the sentence names.
      const way = through.slice(0, -1)
      const key = `inbox.said.descendant.${through.length}${way && `.${way}`}`
      return { sentence: phrase(key, { names }), remarks: [missing] }
    }
    case 'other': {
      const { personId, note } = identity
      const params = {
        ...(personId !== null && { name: nameOf(personId) }),
        ...(note !== null && { note: isolatedText(note) }),
      }
      const key = `inbox.said.other.${note === null ? 'silent' : 'words'}${personId === null ? '' : 'Near'}`
      const sided = side === null || side === 'unknown' ? [] : [`inbox.said.side.${side}`]
      return {
        sentence: phrase(key, params),
        remarks: [...sided.map((of) => phrase(of, { root })), missing],
      }
    }
  }
}

function phrase(key: string, params: NestedPhrase['params'] = {}): NestedPhrase {
  return { key, params }
}
