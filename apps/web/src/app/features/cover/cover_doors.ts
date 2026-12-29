import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { TreeStats } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { destinationPath, type DestinationId } from '../../domain/address/destination'
import { treePath } from '../../domain/address/tree_path'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { RtDoorComponent } from '../../shared/ui/door/door.component'
import { RtDoorsComponent } from '../../shared/ui/door/doors.component'
import type { IconName } from '../../shared/ui/icon/icon-names'
import { RtSectionLabelComponent } from '../../shared/ui/section-label/section-label.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

interface Door {
  to: Exclude<DestinationId, 'home'>
  icon: IconName
  /** What is counted behind it: its part of a test id, and the key of its words. */
  counts: string
  count: (stats: TreeStats) => number
}

const DOORS: readonly Door[] = [
  { to: 'people', icon: 'users', counts: 'ancestors', count: (one) => one.distinctAncestors },
  { to: 'places', icon: 'map', counts: 'countries', count: (one) => one.distinctBirthCountries },
  { to: 'time', icon: 'hourglass', counts: 'generations', count: (one) => one.deepestGeneration },
  { to: 'surnames', icon: 'signature', counts: 'surnames', count: (one) => one.distinctSurnames },
]

/** "What do you want to know?": the other four destinations, with how much there is in each. */
@Component({
  selector: 'app-cover-doors',
  imports: [
    RouterLink,
    RtDoorComponent,
    RtDoorsComponent,
    RtSectionLabelComponent,
    RtStackComponent,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <h2 rt-section-label>{{ heading() }}</h2>
      <ul rt-doors>
        @for (door of doors(); track door.id) {
          <li>
            <a
              rt-door
              [attr.data-testid]="'cover.' + door.id"
              [routerLink]="door.path"
              [icon]="door.icon"
              [name]="door.name"
              [question]="door.question"
              [value]="door.value"
            ></a>
          </li>
        }
      </ul>
    </rt-stack>
  `,
})
export class CoverDoors {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  readonly stats = input.required<TreeStats>()

  protected readonly heading = computed(() => this.texts.key('cover.doors'))
  protected readonly doors = computed(() => {
    const language = this.texts.language()
    return DOORS.map(({ to, icon, counts, count }) => {
      const many = count(this.stats())
      return {
        ...{
          id: counts,
          icon,
          path: `${treePath(this.store.slug() ?? '')}/${destinationPath(to)}`,
        },
        name: this.texts.key(`nav.${to}`),
        question: this.texts.key(`nav.question.${to}`),
        // The door stays, and never says zero.
        value:
          many === 0
            ? null
            : this.texts.key(pluralKey(`cover.${counts}`, many, language), {
                count: numberText(many, language),
              }),
      }
    })
  })
}
