import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { LanguageService } from '../../core/i18n/language.service'
import { EntryText } from '../../core/navigation/entry_text'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { readSearchText } from '../../domain/tree/search_text'
import { searchAnswer } from './search_answer'
import { settledText } from './settled_text'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStickyComponent } from '../../shared/ui/sticky/sticky.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { PersonChooser } from './person_chooser'
import { SurnameChips } from './surname_chips'

/**
 * Finding whoever answers a question ("who am I?"): a search field and its results, each one
 * a choice, which change while somebody types. The
 * field stays at the top of the screen, over the results and the keyboard,
 * and going back finds the text again, which no address ever has. The
 * content is what to show while the field is empty.
 */
@Component({
  selector: 'app-person-finder',
  imports: [
    PersonChooser,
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
      @if (asked() && answer.found(); as found) {
        @if (found.hasMore) {
          {{ 'search.foundMore' | transloco: { count: count() } }}
        } @else if (found.persons.length > 0) {
          {{ countKey() | transloco: { count: count() } }}
        }
      }
    </p>
    @if (asked() === '') {
      <ng-content />
    } @else if (answer.results.error()) {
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
      @if (found.persons.length === 0) {
        <rt-empty-state
          data-testid="search.none"
          icon="search"
          [heading]="'search.noneTitle' | transloco: { text: found.text }"
          [text]="'search.noneText' | transloco"
        >
          @if (answer.similar.hasValue() && answer.similar.value().length > 0) {
            <rt-stack gap="sm">
              <p rtText="label">{{ 'search.similar' | transloco }}</p>
              <app-surname-chips [surnames]="answer.similar.value()" (look)="text.set($event)" />
            </rt-stack>
          }
        </rt-empty-state>
      } @else {
        <app-person-chooser
          [persons]="found.persons"
          [label]="'search.results' | transloco"
          [action]="chooseAction()"
          (choose)="choose.emit($event)"
        />
      }
    } @else {
      <rt-loading-state data-testid="search.loading" [label]="'search.loading' | transloco" />
    }
  `,
})
export class PersonFinder {
  protected readonly store = inject(TreeStore)
  private readonly entry = inject(EntryText)
  private readonly language = inject(LanguageService).language

  readonly label = input.required<string>()
  /** What choosing a result says, when it is not "this is me". */
  readonly chooseAction = input<string>()
  readonly choose = output<string>()

  /** What was here when this entry of the history was left. */
  private readonly restored = readSearchText(this.entry.read())
  protected readonly text = signal(this.restored)
  protected readonly asked = settledText(this.text, () => this.restored)

  protected readonly answer = searchAnswer(this.asked)
  private readonly total = computed(() => this.answer.found()?.persons.length ?? 0)
  protected readonly count = computed(() => numberText(this.total(), this.language()))
  protected readonly countKey = computed(() =>
    pluralKey('search.found', this.total(), this.language())
  )

  constructor() {
    effect(() => this.entry.write(this.asked()))
  }
}
