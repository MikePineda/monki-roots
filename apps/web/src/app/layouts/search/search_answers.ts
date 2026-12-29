import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { lastValue } from '../../core/last_value'
import { entryTextState } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { personPath } from '../../domain/address/person_path'
import { SEARCH_PATH, COMMON_SURNAMES_PATH, treePath } from '../../domain/address/tree_path'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { surnamesEntryText } from '../../domain/surnames/surnames_entry'
import { foundLetters } from '../../domain/tree/found_letters'
import { foldName } from '../../domain/tree/folded_name'
import { personLine } from '../../domain/tree/person_line'
import { searchEntryText } from '../../domain/tree/search_entry'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import type { FoundPerson, FoundSurname } from '../../shared/ui/search-results/search-answer'
import { RtSearchResultsComponent } from '../../shared/ui/search-results/search-results.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { personFaces } from '../people/person_faces'
import { searchAnswer } from './search_answer'
import { SurnameChips } from './surname_chips'

/** As many as somebody takes in at once; the rest are one press away. */
const PERSONS_FIRST = 5
const SURNAMES_SHOWN = 2

/**
 * The answers to what was typed: the closest persons with what each one is to the viewer,
 * and the surnames of the ancestors with that word in them. Everything comes from the tree
 * as it was served: nobody it hides has a name to be found by. The page shows every answer
 * in its place; the popover of the top line leads to the page.
 */
@Component({
  selector: 'app-search-answers',
  imports: [
    RtButtonComponent,
    RtEmptyStateComponent,
    RtSearchResultsComponent,
    RtStackComponent,
    RtTextDirective,
    SurnameChips,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-search-results
      [label]="'search.results' | transloco"
      [surnamesLabel]="'search.surnamesFound' | transloco"
      [status]="status()"
      [people]="people()"
      [surnames]="surnames()"
      [beside]="!opensPage()"
      [allLabel]="allLabel()"
      [allLink]="opensPage() ? allLink() : undefined"
      (all)="allAsked.emit()"
    >
      @if (answer.results.error()) {
        <rt-empty-state
          data-testid="search.failed"
          icon="circle-alert"
          [heading]="'tree.failedTitle' | transloco"
          [text]="'tree.failedText' | transloco"
        >
          <button rt-button type="button" (click)="store.restart()">
            {{ 'tree.retry' | transloco }}
          </button>
        </rt-empty-state>
      } @else if (answer.found(); as found) {
        <rt-empty-state
          data-testid="search.none"
          icon="search"
          [heading]="'search.noneTitle' | transloco: { text: found.text }"
          [text]="'search.noneText' | transloco"
        >
          @if (answer.similar.hasValue() && answer.similar.value().length > 0) {
            <rt-stack gap="sm">
              <p rtText="label">{{ 'search.similar' | transloco }}</p>
              <app-surname-chips [surnames]="answer.similar.value()" (look)="look.emit($event)" />
            </rt-stack>
          }
        </rt-empty-state>
      } @else {
        <p rtText="label" rtTextTone="secondary" data-testid="search.loading">
          {{ 'search.loading' | transloco }}
        </p>
      }
    </rt-search-results>
  `,
})
export class SearchAnswers {
  protected readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()

  /** What somebody typed, once they paused. Never empty. */
  readonly asked = input.required<string>()
  /** Every answer, and not only the closest ones. */
  readonly all = input(false)
  /** Seeing all of them is another page, and not more rows here. */
  readonly opensPage = input(false)
  readonly allAsked = output<void>()
  /** A surname to look for instead. */
  readonly look = output<string>()

  protected readonly answer = searchAnswer(this.asked)
  private readonly persons = computed(() =>
    this.answer.results.error() ? [] : (this.answer.found()?.persons ?? [])
  )

  protected readonly status = computed(() => {
    const found = this.answer.found()
    if (this.persons().length === 0 || !found) return ''
    const count = numberText(found.persons.length, this.texts.language())
    if (found.hasMore) {
      return this.texts.key(this.all() ? 'search.foundMore' : 'search.statusMore', {
        ...{ count, text: found.text },
      })
    }
    const key = pluralKey('search.status', found.persons.length, this.texts.language())
    return this.texts.key(key, { count, text: found.text })
  })

  protected readonly people = computed<FoundPerson[]>(() => {
    const { texts, faces } = this
    const [slug, text] = [this.store.slug() ?? '', this.answer.found()?.text ?? '']
    const shown = this.all() ? this.persons() : this.persons().slice(0, PERSONS_FIRST)
    return shown.flatMap((person) => {
      const link = personPath(slug, person.id)
      if (link === null) return []
      const line = personLine(person, texts.language(), person.kinship)
      const name = faces.nameOf(person)
      return [
        {
          ...{ id: person.id, name, link, legendary: line.legendary },
          face: faces.faceOf(person, faces.branchOf(person.kinship)?.slot),
          detail: line.details.map((phrase) => texts.say(phrase)).join(' · '),
          // What stands in the place of a name was not looked for.
          found: line.name === '' ? [] : foundLetters(name, text),
        },
      ]
    })
  })

  protected readonly allLabel = computed(() => {
    const found = this.answer.found()
    if (this.all() || !found || this.persons().length <= PERSONS_FIRST) return undefined
    const count = numberText(found.persons.length, this.texts.language())
    return this.texts.key(found.hasMore ? 'search.allClosest' : 'search.all', { count })
  })
  protected readonly allLink = computed(() => ({
    link: `${treePath(this.store.slug() ?? '')}/${SEARCH_PATH}`,
    state: entryTextState(searchEntryText({ text: this.asked(), all: true })),
  }))

  private readonly ranking = lastValue(
    this.store.surnameRanking(() => ({ text: this.asked(), page: 0 }))
  )
  protected readonly surnames = computed<FoundSurname[]>(() => {
    const [ranking, text] = [this.ranking(), this.answer.found()?.text]
    // A shorter text than the one that was typed is not what was looked for.
    if (!ranking || !text || foldName(ranking.text ?? '') !== foldName(text)) return []
    const language = this.texts.language()
    return ranking.rows.slice(0, SURNAMES_SHOWN).map(({ surname, key, ancestors }) => ({
      surname,
      detail: this.texts.key(pluralKey('search.surnameFound', ancestors, language), {
        count: numberText(ancestors, language),
      }),
      link: `${treePath(this.store.slug() ?? '')}/${COMMON_SURNAMES_PATH}`,
      state: entryTextState(surnamesEntryText({ text: surname, selected: key })),
    }))
  })
}
