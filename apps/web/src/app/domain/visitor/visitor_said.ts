import {
  VISITOR_NAME_MAX,
  VISITOR_NOTE_MAX,
  type VisitorAnswer,
  type VisitorIdentity,
  type VisitorSide,
} from '@monkiroots/shared'
import { lineCode } from '../tree/descendant_line'
import type { VisitorEnding } from './visitor_ending'

/** What a visitor typed and chose, as the screens have it. */
export interface VisitorSaid {
  /** The full name as it was typed, or `null` when none was asked. */
  name: string | null
  side: VisitorSide | null
  ending: VisitorEnding
}

/**
 * What is sent to the server (`PUT /visitor`). The name goes as it was typed, less the
 * spaces around it; the server keeps it as plain text. A name and a note stop at the
 * length the server takes, so that one letter too many does not refuse the whole answer.
 * A way up is sent as its letters, the ancestor last. "I know nobody here" is another
 * relation about nobody and without words.
 */
export function visitorAnswer({ name, side, ending }: VisitorSaid): VisitorAnswer {
  return { name: typedText(name, VISITOR_NAME_MAX), side, identity: identityOf(ending) }
}

function identityOf(ending: VisitorEnding): VisitorIdentity {
  switch (ending.kind) {
    case 'person':
      return { kind: 'person', personId: ending.personId }
    case 'descendant': {
      const { personId, line, partnerId } = ending.viewer
      return { kind: 'descendant', ancestor: personId, through: lineCode(line), partner: partnerId }
    }
    case 'other':
      return {
        ...{ kind: 'other', personId: ending.personId },
        note: typedText(ending.note, VISITOR_NOTE_MAX),
      }
    case 'nobody':
      return { kind: 'other', personId: null, note: null }
  }
}

/** `null` for nothing typed. Cut by characters, never inside one. */
function typedText(text: string | null, max: number): string | null {
  // To a bound in code units first: anything can be pasted.
  const typed = (text ?? '').slice(0, max * 8).trim()
  if (typed === '') return null
  const characters = [...typed]
  return characters.length <= max ? typed : characters.slice(0, max).join('').trim()
}
