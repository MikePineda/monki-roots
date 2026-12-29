import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { BirthView } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { numberText } from '../../domain/number_text'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { writtenPlacePhrase } from '../../domain/tree/written_place'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { namePlaceholderKey } from '../../domain/tree/name_placeholder'

/** Some of those born in a country: when, where in it, and who they are to the viewer. */
@Component({
  selector: 'app-births-rows',
  imports: [RouterLink, RtListComponent, RtListRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul rt-list [continues]="continues()" [attr.aria-label]="label()">
      @for (row of shown(); track row.id) {
        <li>
          <a
            rt-list-row
            kind="person"
            data-testid="map.person"
            [routerLink]="row.link"
            [heading]="row.name"
            [detail]="row.detail"
            [legendary]="row.legendary"
          ></a>
        </li>
      }
    </ul>
  `,
})
export class BirthsRows {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)

  readonly rows = input.required<readonly BirthView[]>()
  readonly label = input.required<string>()
  readonly continues = input(false)

  protected readonly shown = computed(() => this.rows().map((row) => this.row(row)))

  private row(row: BirthView) {
    const { texts } = this
    const language = texts.language()
    const { id, living, year, approximate, legendary } = row
    const written = writtenPlacePhrase(row.place, language)
    return {
      id,
      name: row.name.trim() || texts.key(namePlaceholderKey({ id, living })),
      detail: [
        texts.say(lifespanPhrase({ birth: year, death: null, year: null }, language)),
        ...(written === null ? [] : [texts.say(written)]),
        ...(approximate ? [texts.key('map.about')] : []),
        texts.key('thread.step', {
          generation: numberText(row.generation, language),
          kinship: row.kinship[language],
        }),
        ...(legendary ? [texts.key('person.legendary')] : []),
      ].join(' · '),
      legendary,
      link: personPath(this.store.slug() ?? '', id),
    }
  }
}
