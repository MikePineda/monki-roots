import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { VISITOR_NOTE_MAX } from '@monkiroots/shared'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { numberText } from '../../domain/number_text'
import { noteLength } from '../../domain/visitor/note_length'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextAreaComponent } from '../../shared/ui/text-area/text-area.component'
import { EntryVisit } from './entry_visit'
import { QuestionHead } from './question_head'

/**
 * What they are to the family in words of their own: to somebody they know, or to nobody
 * of the tree. Then writing is not needed: "I know nobody here" is an answer already.
 */
@Component({
  selector: 'app-words-question',
  imports: [QuestionHead, RtButtonComponent, RtStackComponent, RtTextAreaComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md" data-testid="entry.words">
      <app-question-head [heading]="title()" />
      <rt-text-area
        data-testid="entry.words.field"
        [label]="(about ? 'entry.words.label' : 'entry.words.nobodyLabel') | transloco"
        [hint]="(about ? 'entry.words.hint' : 'entry.words.nobodyHint') | transloco"
        [count]="'entry.words.count' | transloco: { count: count(), max }"
        [error]="isLong() ? ('entry.words.tooLong' | transloco) : undefined"
        [(value)]="visit.words"
      />
      <button
        rt-button
        type="button"
        variant="primary"
        data-testid="entry.words.next"
        [disabled]="isLong() || (about !== null && length() === 0)"
        (click)="next()"
      >
        {{ 'entry.words.next' | transloco }}
      </button>
    </rt-stack>
  `,
})
export class WordsQuestion {
  protected readonly visit = inject(EntryVisit)
  private readonly texts = inject(PhraseTexts)

  /** Whom it is about, or `null` for nobody of the tree. */
  protected readonly about = this.visit.tells()?.personId ?? null
  private readonly persons = inject(TreeStore).persons(() =>
    this.about === null ? undefined : [this.about]
  )
  protected readonly title = computed(() => {
    if (this.about === null) return this.texts.key('entry.words.nobodyTitle')
    const name = this.persons.hasValue() ? this.persons.value().at(0)?.name.trim() : ''
    return name
      ? this.texts.key('entry.words.title', { name })
      : this.texts.key('entry.words.titleHidden')
  })

  protected readonly max = VISITOR_NOTE_MAX
  protected readonly length = computed(() => noteLength(this.visit.words()))
  protected readonly count = computed(() => numberText(this.length(), this.texts.language()))
  protected readonly isLong = computed(() => this.length() > VISITOR_NOTE_MAX)

  protected next(): void {
    const note = this.length() === 0 ? null : this.visit.words()
    void this.visit.finish(
      this.about === null && note === null
        ? { kind: 'nobody' }
        : { kind: 'other', personId: this.about, note }
    )
  }
}
