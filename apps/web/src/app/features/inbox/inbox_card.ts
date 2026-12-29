import type { FeedbackState } from '@monkiroots/shared'
import type { Face } from '../../shared/ui/face/face'
import type { IconName } from '../../shared/ui/icon/icon-names'
import type { MessageState } from '../../shared/ui/message/message-state'

/** Somebody of the tree that a card leads to. */
export interface NamedPerson {
  id: string
  name: string
  face: Face
  path: string
}

/** An entry or a note, in the words of either size of screen. */
export interface InboxCard {
  id: number
  heading: string
  /** The page of whom a note is about; `null` for the tree, and for somebody who left it. */
  link: string | null
  face: Face | null
  icon: IconName | undefined
  /** Over the heading on a desktop: "Aviso sobre". */
  label: string
  state: MessageState | null
  /** What somebody typed, or the sentence that says who they are. */
  words: string
  /** Under the words: remarks, who sent it, when. */
  lines: string[]
  when: string
  /** Whom an entry names, each with the way to their page. */
  people: NamedPerson[]
  /** What a note may be marked, by how it stands. */
  marks: FeedbackState[]
}

/** The change of a note that is on its way, or that did not arrive. */
export interface CardWork {
  id: number
  state: FeedbackState
  kind: 'saving' | 'offline' | 'failed'
}
