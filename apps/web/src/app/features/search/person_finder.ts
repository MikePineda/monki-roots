import {
  ChangeDetectionStrategy,
  Component,
  computed,
  debounced,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
} from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { TreeStore } from '../../core/tree/tree.store'
import type { RelatedPerson } from '../../core/tree/tree_view_models'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { readSearchText } from '../../domain/tree/search_text'
import { PersonList } from '../../layouts/people/person_list'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStickyComponent } from '../../shared/ui/sticky/sticky.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { PersonChooser } from './person_chooser'
import { SurnameChips } from './surname_chips'

/** Long enough to skip the letters of a fast typist, short enough to feel immediate. */
const PAUSE_MS = 120
const PERSONS_SHOWN = 30
const SIMILAR_SURNAMES = 4

/**
 * A search field and its results, which change while somebody types. The
 * field stays at the top of the screen, over the results and the keyboard,
 * and the text lives in the address (`?q=`) so going back finds it. The
 * content is what to show while the field is empty.
 */
@Component({
  selector: 'app-person-finder',
  imports: [
    PersonChooser,
    PersonList,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtStackComponent,
    RtStickyComponent,
    RtTextDirective,
    RtTextFieldComponent,
    SurnameChips,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sticky>
      <rt-text-field
        kind="search"
        data-testid="search.field"
        [label]="label()"
        [clearLabel]="'search.clear' | transloco"
        [(value)]="text"
      />
    </rt-sticky>
    <p rtText="label" aria-live="polite" data-testid="search.count">
      @if (asked() && found(); as found) {
        @if (found.hasMore) {
          {{ 'search.foundMore' | transloco: { count: found.count } }}
        } @else if (found.persons.length > 0) {
          {{ found.countKey | transloco: { count: found.count } }}
        }
      }
    </p>
    @if (asked() === '') {
      <ng-content />
    } @else if (results.error()) {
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
    } @else if (found(); as found) {
      @if (found.persons.length === 0) {
        <rt-empty-state
          data-testid="search.none"
          icon="search"
          [heading]="'search.noneTitle' | transloco: { text: found.text }"
          [text]="'search.noneText' | transloco"
        >
          @if (similar.hasValue() && similar.value().length > 0) {
            <rt-stack gap="sm">
              <p rtText="label">{{ 'search.similar' | transloco }}</p>
              <app-surname-chips [surnames]="similar.value()" (look)="look($event)" />
            </rt-stack>
          }
        </rt-empty-state>
      } @else if (chooses()) {
        <app-person-chooser
          [persons]="found.persons"
          [label]="'search.results' | transloco"
          (choose)="choose.emit($event)"
        />
      } @else {
        <app-person-list
          data-testid="search.results"
          [persons]="found.persons"
          [label]="'search.results' | transloco"
        />
      }
    } @else {
      <rt-loading-state data-testid="search.loading" [label]="'search.loading' | transloco" />
    }
  `,
})
export class PersonFinder {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  private readonly language = inject(LanguageService).language

  readonly label = input.required<string>()
  /** `q`, from the address. */
  readonly query = input<unknown>()
  /** The results are choices instead of links. */
  readonly chooses = input(false)
  readonly choose = output<string>()

  protected readonly text = signal('')
  private readonly pause = debounced(this.text, PAUSE_MS)
  /** What the address says, as far as this field knows. */
  private readonly written = signal('')

  /**
   * The text of the results. What came with the address counts at once, what
   * is typed after a pause; until then the one before stays.
   */
  protected readonly asked = linkedSignal<{ text: string; isSettled: boolean }, string>({
    source: () => {
      const text = readSearchText(this.text())
      const isPaused = this.pause.hasValue() && this.pause.value() === this.text()
      return { text, isSettled: text === '' || text === this.written() || isPaused }
    },
    computation: ({ text, isSettled }, previous) => (isSettled ? text : (previous?.value ?? '')),
  }).asReadonly()

  protected readonly results = this.store.search(this.asked, PERSONS_SHOWN + 1)
  /** The last answer and its text, kept until the next one is here. */
  private readonly answer = linkedSignal<
    { text: string; persons: RelatedPerson[] } | undefined,
    { text: string; persons: RelatedPerson[] } | undefined
  >({
    source: () =>
      this.results.hasValue() ? { text: this.asked(), persons: this.results.value() } : undefined,
    computation: (answer, previous) => answer ?? previous?.value,
  })
  protected readonly found = computed(() => {
    const answer = this.answer()
    if (answer === undefined) return undefined
    const persons = answer.persons.slice(0, PERSONS_SHOWN)
    return {
      text: answer.text,
      persons,
      hasMore: answer.persons.length > PERSONS_SHOWN,
      count: numberText(persons.length, this.language()),
      countKey: pluralKey('search.found', persons.length, this.language()),
    }
  })
  protected readonly similar = this.store.similarSurnames(() => {
    const found = this.found()
    return found?.persons.length === 0 ? found.text : ''
  }, SIMILAR_SURNAMES)

  constructor() {
    effect(() => {
      const query = readSearchText(this.query())
      untracked(() => {
        // An older address on its way back from the router says nothing new.
        if (query === this.written()) return
        this.written.set(query)
        this.text.set(query)
      })
    })
    effect(() => {
      const asked = this.asked()
      untracked(() => {
        if (asked === this.written()) return
        this.written.set(asked)
        void this.router.navigate([], {
          queryParams: { q: asked || null },
          queryParamsHandling: 'merge',
          replaceUrl: true,
          scroll: 'manual',
        })
      })
    })
  }

  look(surname: string): void {
    this.text.set(surname)
  }
}
