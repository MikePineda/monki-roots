import { computed, inject, type Signal } from '@angular/core'
import type { VisitorRecord } from '@monkiroots/shared'
import { personsOfVisitor } from '@monkiroots/shared'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { isolatedText } from '../../domain/inbox/isolated_text'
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
      const said = saidPhrases(visitor, { ...people, root: people.root() })
      const name = visitor.name?.trim()
      const when = momentPhrase(new Date(visitor.updatedAt), clock(), texts.language())
      return {
        id: visitor.id,
        heading: name || texts.key('inbox.nameless'),
        called: name
          ? texts.key('inbox.typedNameOf', { name: isolatedText(name) })
          : texts.key('inbox.nameless'),
        ...{ link: null, face: null, icon: 'user' as const },
        ...{ label: name ? texts.key('inbox.typedName') : null, isTypedHeading: !!name },
        ...{ state: null, marks: [] },
        ...{ words: texts.say(said.sentence), typed: said.typed },
        lines: said.remarks.map((remark) => texts.say(remark)),
        when: texts.say(when),
        people: personsOfVisitor(visitor.identity).flatMap((id) => {
          const { path, ...person } = people.shown(id)
          return path === null ? [] : [{ ...person, path }]
        }),
      }
    })
  )
}
