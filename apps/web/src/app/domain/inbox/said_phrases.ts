import type { VisitorIdentity, VisitorSide } from '@monkiroots/shared'
import type { NestedPhrase } from '../phrase'

type Named = string | NestedPhrase

/** What a visitor said about themselves, as whoever keeps the tree reads it. */
export interface SaidPhrases {
  /** "Dice ser hijo o hija de Zorbel y de Mirvela." */
  sentence: NestedPhrase
  /** Their own words, as they typed them. They stand apart: inside a sentence they could pass for it. */
  typed: string | null
  /** What else helps to place them, and whether somebody may be missing in the tree. */
  remarks: NestedPhrase[]
}

/** What the tree knows of those an answer names. */
export interface SaidPeople {
  named: (personId: string) => Named
  isInTree: (personId: string) => boolean
  /** Whoever the tree was made for, from whom its two sides are told. */
  root: Named
}

/**
 * Every answer as a sentence. "Dice" everywhere: the tree has checked none of it. Whoever
 * is not in the tree comes with the way they gave and what can be done about it, which is
 * never done here.
 */
export function saidPhrases(
  { identity, side }: { identity: VisitorIdentity; side: VisitorSide | null },
  { named, isInTree, root }: SaidPeople
): SaidPhrases {
  const missing = phrase('inbox.said.missing')
  switch (identity.kind) {
    case 'person':
      return {
        sentence: phrase('inbox.said.person', { name: named(identity.personId) }),
        typed: null,
        remarks: isInTree(identity.personId) ? [phrase('inbox.said.present')] : [],
      }
    case 'descendant': {
      const { ancestor, partner, through } = identity
      const names: Named =
        partner === null
          ? named(ancestor)
          : phrase('viewer.both', { first: named(ancestor), second: named(partner) })
      // The last letter is the ancestor, whom the sentence names.
      const way = through.slice(0, -1)
      const key = `inbox.said.descendant.${through.length}${way && `.${way}`}`
      return { sentence: phrase(key, { names }), typed: null, remarks: [missing] }
    }
    case 'other': {
      const { personId, note } = identity
      const params: NestedPhrase['params'] = personId === null ? {} : { name: named(personId) }
      const key = `inbox.said.other.${note === null ? 'silent' : 'words'}${personId === null ? '' : 'Near'}`
      const sided = side === null || side === 'unknown' ? [] : [`inbox.said.side.${side}`]
      return {
        sentence: phrase(key, params),
        typed: note,
        remarks: [...sided.map((of) => phrase(of, { root })), missing],
      }
    }
  }
}

function phrase(key: string, params: NestedPhrase['params'] = {}): NestedPhrase {
  return { key, params }
}
