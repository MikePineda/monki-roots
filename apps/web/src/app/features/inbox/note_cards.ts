import { computed, inject, type Signal } from '@angular/core'
import type { FeedbackEntry, FeedbackState } from '@monkiroots/shared'
import { personsOfVisitor } from '@monkiroots/shared'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { momentPhrase } from '../../domain/inbox/moment_phrase'
import { saidPhrases } from '../../domain/inbox/said_phrases'
import type { MessageLine } from '../../shared/ui/message/message-line'
import type { MessageState } from '../../shared/ui/message/message-state'
import type { InboxCard } from './inbox_card'
import { inboxPeople } from './inbox_people'

const LOOKS: Record<FeedbackState, Omit<MessageState, 'text'>> = {
  new: { tone: 'new' },
  seen: { tone: 'past' },
  done: { tone: 'past', icon: 'check' },
}
/** A note goes forward only: what was solved can be erased. */
const MARKS: Record<FeedbackState, FeedbackState[]> = {
  new: ['seen', 'done'],
  seen: ['done'],
  done: [],
}

/** The notes as cards: whom each is about, what it says, who sent it and what they said they are. */
export function noteCards(notes: () => readonly FeedbackEntry[]): Signal<InboxCard[]> {
  const texts = inject(PhraseTexts)
  const clock = inject(CLOCK)
  const people = inboxPeople(() =>
    notes().flatMap(({ personId, visitor }) => [
      ...(personId === null ? [] : [personId]),
      ...(visitor === null ? [] : personsOfVisitor(visitor.identity)),
    ])
  )
  const senderOf = ({ visitor }: FeedbackEntry): MessageLine[] => {
    if (visitor === null) return [texts.key('inbox.fromNobody')]
    const name = visitor.name?.trim()
    const { sentence, typed } = saidPhrases(visitor, { ...people, root: people.root() })
    return [
      ...(name ? [texts.key('inbox.from'), { typed: name }] : [texts.key('inbox.nameless')]),
      texts.say(sentence),
      ...(typed === null ? [] : [{ typed }]),
    ]
  }

  return computed(() =>
    notes().map((note) => {
      const about = note.personId === null ? null : people.shown(note.personId)
      const when = texts.say(momentPhrase(new Date(note.createdAt), clock(), texts.language()))
      const heading = about?.name ?? texts.key('inbox.tree')
      return {
        ...{ id: note.id, heading, called: heading },
        ...{ link: about?.path ?? null, face: about?.face ?? null },
        icon: about === null ? ('feather' as const) : undefined,
        ...{ label: texts.key('inbox.noteAbout'), isTypedHeading: false },
        state: { ...LOOKS[note.state], text: texts.key(`inbox.state.${note.state}`) },
        ...{ words: null, typed: note.text },
        lines: senderOf(note),
        ...{ when, people: [], marks: MARKS[note.state] },
      }
    })
  )
}
