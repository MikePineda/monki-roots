import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { GrandparentBranch } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { AliveView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { GRANDPARENT_SLOTS } from '../../domain/tree/grandparent_slot'
import type { BranchRef } from '../../shared/ui/branch/branch'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'

/** Some of those who were alive in a year: how old they were, and who they are to the viewer. */
@Component({
  selector: 'app-alive-rows',
  imports: [RouterLink, RtListComponent, RtListRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [continues]="continues()" [attr.aria-label]="label()">
      @for (row of shown(); track row.id) {
        <li>
          <a
            rt-list-row
            kind="person"
            data-testid="timeline.alive"
            [routerLink]="row.link"
            [heading]="row.name"
            [detail]="row.detail"
            [branch]="row.branch"
            [legendary]="row.legendary"
          ></a>
        </li>
      }
    </ul>
  `,
})
export class AliveRows {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  readonly rows = input.required<readonly AliveView[]>()
  readonly label = input.required<string>()
  /** How each grandparent is called on this page. */
  readonly names = input.required<Record<GrandparentBranch, string>>()
  readonly continues = input(false)

  protected readonly shown = computed(() => this.rows().map((row) => this.row(row)))

  private row(row: AliveView) {
    const { texts } = this
    const language = texts.language()
    const { id, living, life, age, branch, legendary } = row
    const years = texts.key(pluralKey('timeline.age', age.years, language), {
      count: numberText(age.years, language),
    })
    return {
      id,
      name: row.name.trim() || texts.key(namePlaceholderKey({ id, living })),
      detail: [
        age.isEstimate ? texts.key('timeline.about', { age: years }) : years,
        texts.say(lifespanPhrase({ birth: life.from, death: life.to, year: null }, language)),
        texts.key('thread.step', {
          generation: numberText(row.generation, language),
          kinship: row.kinship[language],
        }),
        ...(legendary ? [texts.key('person.legendary')] : []),
      ].join(' · '),
      branch: branch
        ? ({ slot: GRANDPARENT_SLOTS[branch], name: this.names()[branch] } satisfies BranchRef)
        : undefined,
      legendary,
      link: personPath(this.store.slug() ?? '', id),
    }
  }
}
