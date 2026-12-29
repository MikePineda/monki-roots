import type { FeedbackState } from '@monkiroots/shared'
import type { Face } from '../../shared/ui/face/face'
import type { IconName } from '../../shared/ui/icon/icon-names'
import type { MessageLine } from '../../shared/ui/message/message-line'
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
  /** The heading where it stands without its label: "Dice llamarse Brixa" when it was typed. */
  called: string
  /** The page of whom a note is about; `null` for the tree, and for somebody who left it. */
  link: string | null
  face: Face | null
  icon: IconName | undefined
  /** Over the heading: "Aviso sobre" on a desktop, and "Dice llamarse" everywhere. */
  label: string | null
  /** The heading is what somebody typed: its label is what tells it from the words of the app. */
  isTypedHeading: boolean
  state: MessageState | null
  /** The sentence of the app that says who they are; a note has none. */
  words: string | null
  /** What somebody typed: a note, or who they are in their own words. */
  typed: string | null
  /** Under the words: remarks, who sent it, when. */
  lines: MessageLine[]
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
