import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { NAMES_OFFERED, TreeStore } from '../../core/tree/tree.store'
import type { NameCandidate, ParentSuggestion } from '../../core/tree/tree_view_models'
import { matchedWords } from '../../domain/entry/matched_words'
import { parentsGroups, suggestionPressed } from '../../domain/entry/suggested_parents'
import { numberText } from '../../domain/number_text'
import { pluralKey } from '../../domain/plural_key'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtTextFieldComponent } from '../../shared/ui/text-field/text-field.component'
import { personFaces } from '../people/person_faces'
import { settledText } from '../search/settled_text'
import { answersInSight } from './answers_in_sight'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'
import { relativeWords } from './relative_words'
import { soFar } from './so_far'
import { TreeFailed } from './tree_failed'

/**
 * "What is your name?", and who that may be while they type: themselves, or whose child or
 * grandchild they are. One press says it, and a page of its own asks whether it is right.
 */
@Component({
  selector: 'app-name-question',
  imports: [
    QuestionHead,
    RtButtonComponent,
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
    <rt-split kind="halves" data-testid="entry.name">
      <rt-stack gap="md">
        <app-question-head [heading]="'entry.name.title' | transloco" />
        <rt-text-field
          #field
          kind="search"
          icon="user"
          autocomplete="name"
          ofNames
          data-testid="entry.name.field"
          [label]="'entry.name.label' | transloco"
          [clearLabel]="'entry.name.clear' | transloco"
          [(value)]="visit.name"
        />
        <p rtText="caption">{{ 'entry.name.hint' | transloco }}</p>
      </rt-stack>
      <rt-stack #answers rtSplitSide gap="md">
        <p rtText="label" aria-live="polite" data-testid="entry.name.count">{{ count() }}</p>
        @if (asked() === '') {
          <rt-stack gap="sm" data-testid="entry.name.how">
            <h2 rtText="name">{{ 'entry.name.how.title' | transloco }}</h2>
            @for (line of how; track line.key) {
              <rt-note
                tone="plain"
                [icon]="line.icon"
                [text]="'entry.name.how.' + line.key | transloco"
              />
            }
          </rt-stack>
        } @else {
          @if (mayBe.error() || parents.error()) {
            <app-tree-failed />
          }
          @if (people(); as people) {
            @if (people.rows.length > 0) {
              <rt-stack gap="sm">
                <h2 rtText="name" data-testid="entry.name.you">
                  {{ 'entry.name.you' | transloco }}
                </h2>
                <rt-option-group>
                  @for (row of rows(); track row.candidate.person.id) {
                    <button
                      rt-people-option
                      type="button"
                      data-testid="entry.name.candidate"
                      [faces]="row.faces"
                      [heading]="row.heading"
                      [found]="row.found"
                      [detail]="row.detail"
                      (click)="itIs(row.candidate)"
                    ></button>
                  }
                </rt-option-group>
                @if (people.hasMore) {
                  <button
                    rt-button
                    type="button"
                    data-testid="entry.name.morePeople"
                    (click)="peoplePage.set(people.page + 1)"
                  >
                    {{ 'entry.more' | transloco }}
                  </button>
                }
              </rt-stack>
            }
          }
          @for (group of groups(); track group.question) {
            <rt-stack gap="sm">
              <h2 rtText="name" [attr.data-testid]="'entry.name.' + group.question">
                {{ group.title }}
              </h2>
              <rt-option-group>
                @for (row of group.rows; track row.id) {
                  <button
                    rt-people-option
                    type="button"
                    data-testid="entry.name.parents"
                    [faces]="row.faces"
                    [heading]="row.heading"
                    [found]="row.found"
                    [detail]="row.detail"
                    (click)="theyAre(row.suggestion)"
                  ></button>
                }
              </rt-option-group>
            </rt-stack>
          }
          @if (family()?.hasMore) {
            <button
              rt-button
              type="button"
              data-testid="entry.name.moreParents"
              (click)="parentsPage.set(family()!.page + 1)"
            >
              {{ 'entry.more' | transloco }}
            </button>
          }
          @if (isNobody()) {
            <rt-note
              icon="search"
              data-testid="entry.name.none"
              [text]="(hidesNames() ? 'entry.name.noneHidden' : 'entry.name.none') | transloco"
            />
          }
          <button
            rt-option
            type="button"
            icon="users"
            data-testid="entry.name.notHere"
            [heading]="'entry.name.notHere' | transloco"
            [detail]="'entry.name.notHereDetail' | transloco"
            (click)="visit.go('people')"
          ></button>
        }
      </rt-stack>
    </rt-split>
  `,
})
export class NameQuestion {
  protected readonly visit = inject(EntryVisit)
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()
  private readonly words = relativeWords()

  protected readonly how = [
    { key: 'you', icon: 'user' },
    { key: 'parents', icon: 'users' },
    { key: 'press', icon: 'check' },
    { key: 'other', icon: 'circle-help' },
  ] as const

  private readonly field = viewChild.required('field', { read: ElementRef })
  private readonly answers = viewChild.required('answers', { read: ElementRef })

  /** What was typed before this question was left, which counts at once. */
  private readonly restored = this.visit.name().trim()
  protected readonly asked = settledText(this.visit.name, () => this.restored)

  /** Whoever was pressed as themselves is not offered as their own parent. */
  private readonly except = computed(() => {
    const pending = this.visit.pending()
    return pending?.kind === 'person' ? pending.person.id : null
  })
  protected readonly peoplePage = linkedSignal({ source: this.asked, computation: () => 0 })
  protected readonly parentsPage = linkedSignal({ source: this.asked, computation: () => 0 })
  protected readonly mayBe = this.store.whoMayBe(() => this.typed(this.peoplePage()))
  protected readonly parents = this.store.parentsMayBe(() => {
    const typed = this.typed(this.parentsPage())
    return typed && { ...typed, except: this.except() }
  })

  protected readonly people = soFar<NameCandidate>(
    computed(() => {
      if (!this.mayBe.hasValue()) return undefined
      const { candidates, total, page } = this.mayBe.value()
      return { of: this.asked(), rows: candidates, total, page }
    }),
    NAMES_OFFERED
  )
  protected readonly family = soFar<ParentSuggestion>(
    computed(() => {
      if (!this.parents.hasValue()) return undefined
      const { suggestions, total, page } = this.parents.value()
      return { of: this.asked(), rows: suggestions, total, page }
    }),
    NAMES_OFFERED
  )
  protected readonly hidesNames = computed(
    () => this.mayBe.hasValue() && !this.mayBe.value().livingAreNamed
  )

  protected readonly rows = computed(() => {
    const { of = '', rows = [] } = this.people() ?? {}
    return rows.map((candidate) => {
      const heading = this.faces.nameOf(candidate.person)
      return {
        ...{ candidate, heading, faces: [this.faces.faceOf(candidate.person)] },
        ...{ found: matchedWords(heading, of), detail: this.words.ofCandidate(candidate) },
      }
    })
  })

  protected readonly groups = computed(() => {
    const { of = '', rows = [] } = this.family() ?? {}
    const language = this.texts.language()
    return parentsGroups(rows).map(({ question, suggestions }) => ({
      question,
      title: this.texts.key(pluralKey(`entry.name.are.${question}`, suggestions.length, language)),
      rows: suggestions.map((suggestion) => {
        const { person, partner, kind } = suggestion
        const people = partner === null ? [person] : [person, partner]
        const heading = this.words.names(people)
        return {
          ...{ suggestion, heading, id: `${kind} ${people.map(({ id }) => id).join(' ')}` },
          faces: people.map((one) => this.faces.faceOf(one)),
          ...{ found: matchedWords(heading, of), detail: this.words.ofParents(suggestion) },
        }
      }),
    }))
  })

  private readonly total = computed(() => {
    const [people, family] = [this.people(), this.family()]
    if (this.asked() === '' || people === undefined || family === undefined) return null
    return people.total + family.total
  })
  protected readonly isNobody = computed(() => this.total() === 0)
  /** Said politely each time it changes, on a line that is always there. */
  protected readonly count = computed(() => {
    const [total, language] = [this.total(), this.texts.language()]
    return total === null || total === 0
      ? ''
      : this.texts.key(pluralKey('entry.name.found', total, language), {
          count: numberText(total, language),
        })
  })

  constructor() {
    answersInSight(this.field, this.answers, () => this.asked() !== '' && this.total() !== null)
  }

  private typed(page: number) {
    const name = this.asked()
    return name === '' ? undefined : { name, side: this.visit.side() ?? 'unknown', page }
  }

  protected itIs(candidate: NameCandidate): void {
    const detail = this.words.ofCandidate(candidate)
    this.visit.pending.set({ kind: 'person', person: candidate.person, detail })
    void this.visit.go('confirm')
  }

  protected theyAre(suggestion: ParentSuggestion): void {
    const pressed = suggestionPressed(suggestion)
    const { person, partner } = suggestion
    if (pressed.kind === 'whole') {
      const people = partner === null ? [person] : [person, partner]
      this.visit.pending.set({ kind: 'parents', viewer: pressed.viewer, people })
      void this.visit.go('confirm')
      return
    }
    const { personId, steps, partnerId } = pressed
    this.visit.ask({ personId, steps, partnerId, from: 'name' }, person.gender)
  }
}
