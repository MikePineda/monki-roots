import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  signal,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { FeedbackNotes } from '../../core/visitor/feedback_notes'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import type { NoteAbout } from './note_about'
import { NoteSheet } from './note_sheet'

/**
 * The row "¿Algo no cuadra?" and the sheet it opens. While a note of this tree waits unsent,
 * or nobody knows whether it arrived, it says so, wherever it stands: that is where whoever closed the sheet finds it again.
 */
@Component({
  selector: 'app-note-row',
  imports: [NoteSheet, RtListRowComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      rt-list-row
      type="button"
      icon="circle-help"
      aria-haspopup="dialog"
      data-testid="note.offer"
      [wash]="wash()"
      [kind]="wash() ? 'setting' : 'destination'"
      [heading]="'note.action' | transloco"
      [detail]="detail() | transloco"
      [attr.aria-disabled]="isSending() || null"
      (click)="offer()"
    ></button>
    <!-- Nothing of it is on the page until somebody asks for it; then it stays, to close. -->
    @if (wasOpened()) {
      <app-note-sheet [about]="about()" [(open)]="open" />
    }
  `,
})
export class NoteRow {
  private readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly notes = inject(FeedbackNotes)

  /** `null` for the tree in general. */
  readonly about = input<NoteAbout | null>(null)
  /** By itself at the foot of a page, in place of one more row of a card. */
  readonly wash = input(false, { transform: booleanAttribute })

  protected readonly open = signal(false)
  protected readonly wasOpened = signal(false)
  /** Its page was left while it went: what became of it is said here when it is known. */
  protected readonly isSending = computed(() => {
    const slug = this.store.slug()
    return slug !== null && this.notes.isSending(slug)
  })
  protected readonly detail = computed(() => {
    const slug = this.store.slug()
    if (this.isSending()) return 'note.onItsWay'
    if (slug !== null && this.notes.mayHaveArrived(slug)) return 'note.unsure'
    if (slug !== null && this.notes.unsent(slug) !== null) return 'note.waiting'
    return this.gate.isKeeper() ? 'note.detailForKeeper' : 'note.detail'
  })

  protected offer(): void {
    if (this.isSending()) return
    this.wasOpened.set(true)
    this.open.set(true)
  }
}
