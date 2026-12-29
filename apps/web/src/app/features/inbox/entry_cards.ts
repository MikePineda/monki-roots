import { computed, inject, type Signal } from '@angular/core'
import type { VisitorRecord } from '@monkiroots/shared'
import { personsOfVisitor } from '@monkiroots/shared'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { momentPhrase } from '../../domain/inbox/moment_phrase'
import { saidPhrases } from '../../domain/inbox/said_phrases'
import type { InboxCard } from './inbox_card'
import { inboxPeople } from './inbox_people'

/** Who came in, as cards: the name they typed, who they say they are, and whom they named. */
export function entryCards(visitors: () => readonly VisitorRecord[]): Signal<InboxCard[]> {
  const texts = inject(PhraseTexts)
  const clock = inject(CLOCK)
  const people = inboxPeople(() => visitors().flatMap(({ identity }) => personsOfVisitor(identity)))

  return computed(() =>
    visitors().map((visitor) => {
      const { sentence, remarks } = saidPhrases(visitor, people.named, people.root())
      const when = momentPhrase(new Date(visitor.updatedAt), clock(), texts.language())
      return {
        id: visitor.id,
        heading: visitor.name?.trim() || texts.key('inbox.nameless'),
        ...{ link: null, face: null, icon: 'user' as const },
        ...{ label: texts.key('inbox.entryOf'), state: null, marks: [] },
        words: texts.say(sentence),
        lines: remarks.map((remark) => texts.say(remark)),
        when: texts.say(when),
        people: personsOfVisitor(visitor.identity).flatMap((id) => {
          const { path, ...person } = people.shown(id)
          return path === null ? [] : [{ ...person, path }]
        }),
      }
    })
  )
}
