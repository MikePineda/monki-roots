import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { FanColour } from '../../domain/fan/fan_address'
import type { FanColouring } from '../../domain/fan/fan_colouring'
import type { FanPlace } from '../../domain/fan/fan_places'
import { pluralKey } from '../../domain/plural_key'
import { personPath } from '../../domain/address/person_path'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import { GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { shortKinship } from '../../domain/tree/kinship_phrase'
import { personYears } from '../../domain/tree/person_line'
import { isSaidToLive } from '../../domain/tree/said_to_live'
import { rowFace } from '../../layouts/people/row_face'
import {
  RtGenerationListComponent,
  type ListedGeneration,
  type ListedPerson,
} from '../../shared/ui/generation-list/generation-list.component'
import { FanTexts } from './fan_texts'

/**
 * Everybody in the fan as rows, generation by generation: a face, the whole name, the years,
 * what they are to the viewer and what the colour of the fan says of them.
 */
@Component({
  selector: 'app-fan-people',
  imports: [RtGenerationListComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-generation-list
      data-testid="fan.table"
      [generations]="generations()"
      [label]="'fan.tableLabel' | transloco"
      [choiceLabel]="'people.which' | transloco"
      [value]="generation()"
      (valueChange)="generationChange.emit($event)"
    />
  `,
})
export class FanPeople {
  private readonly texts = inject(FanTexts)
  private readonly phrases = inject(PhraseTexts)
  private readonly face = rowFace()
  private readonly store = inject(TreeStore)

  readonly places = input.required<readonly FanPlace[]>()
  readonly colouring = input.required<FanColouring>()
  readonly colour = input.required<FanColour>()
  /** The fan is around the viewer: these are "your" grandparents. */
  readonly isTheirs = input.required<boolean>()
  readonly generation = input.required<number>()
  readonly generationChange = output<number>()

  protected readonly generations = computed<ListedGeneration[]>(() => {
    const generations = new Map<number, FanPlace[]>()
    for (const place of this.places()) {
      const others = generations.get(place.generation)
      if (others) others.push(place)
      else generations.set(place.generation, [place])
    }
    const whose = this.isTheirs() ? 'yours' : 'theirs'
    return [...generations].map(([generation, places]) => {
      const known = places.filter(({ person }) => deviceOnlyKind(person.id) === null)
      const persons = new Set(known.map(({ person }) => person.id)).size
      const who = this.texts.key(`people.${whose}.${generation}`)
      const total = 2 ** generation
      return {
        id: generation,
        label:
          generation === 0 || persons === 0
            ? who
            : this.texts.key('people.group', { who, persons: this.persons(persons) }),
        short: this.texts.key(`people.short.${generation}`),
        ...(known.length > 0 &&
          known.length < total && {
            detail: this.texts.key('people.known', {
              known: this.texts.count(known.length),
              total: this.texts.count(total),
            }),
          }),
        people: places.map((place) => this.row(place)),
      }
    })
  })

  private persons(count: number): string {
    const { language } = this.texts
    return this.texts.key(pluralKey('sky.persons', count, language()), {
      count: this.texts.count(count),
    })
  }

  private row({ position, person, slot, repeated }: FanPlace): ListedPerson {
    const { texts } = this
    const language = texts.language()
    const [years] = personYears(person, language)
    const marks = this.colour() === 'grandparent' ? slot : null
    const { value } = this.colouring().markAt(position)
    return {
      id: String(position),
      name: texts.name(person),
      face: this.face(person, slot && this.isTheirs() ? slot : undefined),
      detail: [
        years ? texts.say(years) : isSaidToLive(person) ? texts.key('fan.livingYears') : '',
        this.phrases.say(shortKinship(person.kinship, language)),
        // The marker says it, with the name of the grandparent.
        marks === null ? texts.say(value) : '',
        repeated ? texts.key('fan.repeatedShort') : '',
      ]
        .filter((text) => text !== '')
        .join(' · '),
      ...(marks && {
        branch: {
          slot: marks,
          name: texts.say(value) || texts.key(`cover.grandparent.${GRANDPARENTS[marks - 1]}`),
        },
      }),
      legendary: person.reliability === 'legendary',
      link: personPath(this.store.slug() ?? '', person.id),
    }
  }
}
