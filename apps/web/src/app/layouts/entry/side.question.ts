import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import type { VisitorSide } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import type { TreeSide } from '../../core/tree/tree_view_models'
import { listed } from '../../domain/listed'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtOptionGroupComponent } from '../../shared/ui/option/option-group.component'
import { RtOptionComponent } from '../../shared/ui/option/option.component'
import { RtPeopleOptionComponent } from '../../shared/ui/people-option/people-option.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { personFaces } from '../people/person_faces'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'
import { TreeFailed } from './tree_failed'

/**
 * "Which side of the family are you from?": the grandparents of each side of whoever the
 * tree starts from, both, or no idea. It only puts the likeliest first later on.
 */
@Component({
  selector: 'app-side-question',
  imports: [
    QuestionHead,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtOptionComponent,
    RtOptionGroupComponent,
    RtPeopleOptionComponent,
    RtStackComponent,
    TranslocoPipe,
    TreeFailed,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md" data-testid="entry.side">
      <app-question-head
        [heading]="'entry.side.title' | transloco"
        [lead]="'entry.side.lead' | transloco"
      />
      @if (sides.error()) {
        <app-tree-failed />
      } @else if (options(); as options) {
        <rt-option-group [columns]="2">
          @for (option of options; track option.side) {
            <button
              rt-people-option
              type="button"
              size="side"
              [attr.data-testid]="'entry.side.' + option.side"
              [faces]="option.faces"
              [heading]="option.heading"
              [names]="option.names"
              [detail]="option.detail"
              (click)="choose(option.side)"
            ></button>
          }
        </rt-option-group>
        <rt-option-group [columns]="2">
          @for (side of others; track side) {
            <button
              rt-option
              type="button"
              size="short"
              [attr.data-testid]="'entry.side.' + side"
              [heading]="'entry.side.' + side | transloco"
              (click)="choose(side)"
            ></button>
          }
        </rt-option-group>
        <rt-note tone="plain" icon="circle-help" [text]="'entry.side.hint' | transloco" />
      } @else {
        <rt-loading-state [label]="'entry.loading' | transloco" />
      }
    </rt-stack>
  `,
})
export class SideQuestion {
  private readonly visit = inject(EntryVisit)
  private readonly texts = inject(PhraseTexts)
  private readonly faces = personFaces()
  protected readonly sides = inject(TreeStore).sides()
  protected readonly others = ['both', 'unknown'] as const

  /** Without a side that the tree says nothing about: nobody can tell it is theirs. */
  protected readonly options = computed(() => {
    if (!this.sides.hasValue()) return null
    const { paternal, maternal } = this.sides.value()
    return [paternal, maternal].flatMap((side) => this.option(side) ?? [])
  })

  constructor() {
    // Neither side is known: there is nothing to choose between.
    effect(() => {
      if (this.options()?.length !== 0) return
      untracked(() => {
        this.visit.side.set('unknown')
        void this.visit.stay('name')
      })
    })
  }

  protected choose(side: VisitorSide): void {
    this.visit.side.set(side)
    void this.visit.go('name')
  }

  private option({ side, parent, grandfather, grandmother, title }: TreeSide) {
    if (title.kind === 'unknown') return null
    const couple = [grandfather, grandmother].filter((person) => person !== null)
    const shown = couple.length > 0 ? couple : parent === null ? [] : [parent]
    const row = (names: string[]) => listed(names, this.texts.language())
    const isSurname = title.kind === 'surname'
    return {
      side,
      faces: shown.map((person) => this.faces.faceOf(person)),
      heading: isSurname
        ? this.texts.key('entry.side.surname', { surname: title.surname })
        : row(title.names),
      names: isSurname ? row(shown.map((person) => this.faces.shortNameOf(person))) : null,
      detail:
        couple.length > 0 && parent !== null
          ? this.texts.key('entry.side.parentsOf', { name: this.faces.shortNameOf(parent) })
          : null,
    }
  }
}
