import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { RelatedPerson } from '../../core/tree/tree_view_models'
import { matchedWords } from '../../domain/entry/matched_words'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { lifespanPhrase } from '../../domain/thread/lifespan_phrase'
import { DESCENDANT_STEPS } from '../../domain/tree/descendant_line'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { personFaces } from '../people/person_faces'
import { searchAnswer } from '../search/search_answer'
import { settledText } from '../search/settled_text'
import { answersInSight } from './answers_in_sight'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'
import { TreeFailed } from './tree_failed'

const NEAREST = 12
/** Before "show all": the last option of the page is seen without looking for it. */
const NEAREST_FIRST = 4

/**
 * For whoever does not show up by their name: somebody of the tree they know, looked for or
 * among the closest family, or nobody at all.
 */
@Component({
  selector: 'app-people-question',
  imports: [
    QuestionHead,
    RtButtonComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtOptionComponent,
    RtOptionGroupComponent,
    RtPeopleOptionComponent,
    RtSplitComponent,
    RtStackComponent,
    RtTextDirective,
    RtTextFieldComponent,
    TranslocoPipe,
    TreeFailed,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-split kind="halves" data-testid="entry.people">
      <rt-stack gap="md">
        <app-question-head
          [eyebrow]="'entry.people.eyebrow' | transloco"
          [heading]="'entry.people.title' | transloco"
        />
        <rt-text-field
          #field
          kind="search"
          data-testid="entry.people.field"
          [label]="'entry.people.label' | transloco"
          [clearLabel]="'entry.people.clear' | transloco"
          [(value)]="visit.search"
        />
      </rt-stack>
      <rt-stack #answers rtSplitSide gap="md">
        <p rtText="label" aria-live="polite" data-testid="entry.people.count">{{ count() }}</p>
        @if (nearest.error() || answer.results.error()) {
          <app-tree-failed />
        } @else if (rows(); as rows) {
          @if (rows.length > 0) {
            <rt-stack gap="sm">
              <h2 rtText="name">
                {{ (asked() ? 'entry.people.results' : 'entry.people.nearest') | transloco }}
              </h2>
              <rt-option-group>
                @for (row of rows; track row.person.id) {
                  <button
                    rt-people-option
                    type="button"
                    data-testid="entry.people.one"
                    [faces]="row.faces"
                    [heading]="row.heading"
                    [found]="row.found"
                    [detail]="row.detail"
                    (click)="choose(row.person)"
                  ></button>
                }
              </rt-option-group>
              @if (hidden() > 0) {
                <button
                  rt-button
                  type="button"
                  data-testid="entry.people.all"
                  (click)="showsAll.set(true)"
                >
                  {{ 'entry.people.all' | transloco: { count: rows.length + hidden() } }}
                </button>
              }
            </rt-stack>
          } @else if (asked()) {
            <rt-note icon="search" [text]="'entry.people.none' | transloco" />
          }
        } @else {
          <rt-loading-state [label]="'entry.loading' | transloco" />
        }
        <button
          rt-option
          type="button"
          icon="circle-help"
          data-testid="entry.people.nobody"
          [heading]="'entry.people.nobody' | transloco"
          [detail]="'entry.people.nobodyDetail' | transloco"
          (click)="visit.tell(null)"
        ></button>
      </rt-stack>
    </rt-split>
  `,
})
export class PeopleQuestion {
  protected readonly visit = inject(EntryVisit)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()

  private readonly field = viewChild.required('field', { read: ElementRef })
  private readonly answers = viewChild.required('answers', { read: ElementRef })
  private readonly restored = this.visit.search().trim()
  protected readonly asked = settledText(this.visit.search, () => this.restored)
  protected readonly answer = searchAnswer(this.asked)
  protected readonly nearest = inject(TreeStore).nearest(NEAREST)
  protected readonly showsAll = signal(false)

  /** How many of the closest are not on screen yet. */
  protected readonly hidden = computed(() =>
    this.asked() !== '' || this.showsAll() || !this.nearest.hasValue()
      ? 0
      : Math.max(0, this.nearest.value().length - NEAREST_FIRST)
  )
  /** `null` while the tree has not answered. */
  protected readonly rows = computed(() => {
    const text = this.asked()
    const nearest = this.nearest.hasValue() ? this.nearest.value() : null
    const persons = text
      ? (this.answer.found()?.persons ?? null)
      : (nearest?.slice(0, nearest.length - this.hidden()) ?? null)
    return (
      persons?.map((person) => {
        const heading = this.faces.nameOf(person)
        return {
          ...{ person, heading, faces: [this.faces.faceOf(person)] },
          ...{ found: matchedWords(heading, text), detail: this.years(person) },
        }
      }) ?? null
    )
  })
  protected readonly count = computed(() => {
    const [found, language] = [this.answer.found(), this.texts.language()]
    if (this.asked() === '' || found === undefined || found.persons.length === 0) return ''
    const count = numberText(found.persons.length, language)
    return found.hasMore
      ? this.texts.key('search.foundMore', { count })
      : this.texts.key(pluralKey('search.found', found.persons.length, language), { count })
  })

  constructor() {
    answersInSight(
      this.field,
      this.answers,
      () => this.asked() !== '' && this.answer.found() !== undefined
    )
  }

  protected choose({ id, gender }: RelatedPerson): void {
    const about = { personId: id, steps: DESCENDANT_STEPS, partnerId: null }
    this.visit.ask({ ...about, from: 'people' }, gender)
  }

  /** Of the dead only: nobody alive is told by a year. */
  private years(person: RelatedPerson): string | null {
    return person.living ? null : this.texts.say(lifespanPhrase(person, this.texts.language()))
  }
}
