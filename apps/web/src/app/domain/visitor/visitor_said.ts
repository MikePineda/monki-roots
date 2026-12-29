import {
  plainText,
  VISITOR_NAME_MAX,
  VISITOR_NOTE_MAX,
  type VisitorAnswer,
  type VisitorIdentity,
  type VisitorSide,
} from '@monkiroots/shared'
import { lineCode } from '../tree/descendant_line'
import type { DescendantViewer } from '../tree/descendant_viewer'
import { DEVICE_VIEWER_ID, isDeviceOnly } from '../tree/device_only_person'
import type { VisitorEnding } from './visitor_ending'

/** What a visitor typed and chose, as the screens have it. */
export interface VisitorSaid {
  /** The full name as it was typed, or `null` when none was asked. */
  name: string | null
  side: VisitorSide | null
  ending: VisitorEnding
  /**
   * From whom this device draws the tree when it is somebody the tree does not have
   * (`TreeStore.descendantViewer`): what "you" stands for, should the ending name it.
   */
  descends?: DescendantViewer | null
}

/**
 * What is sent to the server (`PUT /visitor`). A name and a note go as the server would
 * keep them, by its own rule (`plainText`): what was typed, without the spaces around it,
 * with one space where there were several and without any character that nobody sees. A
 * text with nothing to see in it is none. Both stop at the length the server takes, so
 * that one letter too many does not refuse the whole answer.
 * A way up is sent as its letters, the ancestor last. "I know nobody here" is another
 * relation about nobody and without words.
 *
 * Nobody who exists on a device only is ever in it (`isDeviceOnly`): such an id means
 * nothing to the server, and is nothing it should learn. "You" is sent as the way up it
 * stands for (`descends`), or as another relation about nobody when that is not known; a
 * relative in between, or a partner, of the device is left out.
 */
export function visitorAnswer({ name, side, ending, descends }: VisitorSaid): VisitorAnswer {
  const identity = identityOf(ending, descends ?? null)
  return { name: typedText(name, VISITOR_NAME_MAX), side, identity }
}

const ABOUT_NOBODY: VisitorIdentity = { kind: 'other', personId: null, note: null }

function identityOf(ending: VisitorEnding, descends: DescendantViewer | null): VisitorIdentity {
  switch (ending.kind) {
    case 'person':
      if (!isDeviceOnly(ending.personId)) return { kind: 'person', personId: ending.personId }
      return ending.personId === DEVICE_VIEWER_ID && descends !== null
        ? wayUp(descends)
        : ABOUT_NOBODY
    case 'descendant':
      return wayUp(ending.viewer)
    case 'other':
      return {
        ...{ kind: 'other', personId: ofTheTree(ending.personId) },
        note: typedText(ending.note, VISITOR_NOTE_MAX),
      }
    case 'nobody':
      return ABOUT_NOBODY
  }
}

function wayUp({ personId, line, partnerId }: DescendantViewer): VisitorIdentity {
  const ancestor = ofTheTree(personId)
  if (ancestor === null) return ABOUT_NOBODY
  return { kind: 'descendant', ancestor, through: lineCode(line), partner: ofTheTree(partnerId) }
}

/** The id as it may leave the device: `null` for nobody, and for somebody of the device. */
function ofTheTree(personId: string | null): string | null {
  return personId === null || isDeviceOnly(personId) ? null : personId
}

/** `null` for nothing typed, or nothing that can be seen. Cut by characters, never inside one. */
function typedText(text: string | null, max: number): string | null {
  // To the bound of the rule first: anything can be pasted, and it reads nothing longer.
  const bound = max * 8
  const typed = plainText((text ?? '').slice(0, bound), bound) ?? ''
  const characters = [...typed]
  const kept =
    characters.length <= max ? typed : (plainText(characters.slice(0, max).join(''), max) ?? '')
  return kept === '' ? null : kept
}
