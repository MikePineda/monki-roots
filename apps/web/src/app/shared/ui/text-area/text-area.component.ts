import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  viewChild,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/**
 * A labelled text of several lines: its label above, four lines on the paper of a card with
 * round corners, and under them who reads it and how much room is left. Its edge is the
 * accent while it is in use. A text that is too long is never cut: `error` says it, in ink
 * with an icon, and whoever wrote it shortens it.
 */
@Component({
  selector: 'rt-text-area',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2' },
  template: `
    <label class="type-body-strong wrap-anywhere text-ink-1" [attr.for]="id">{{ label() }}</label>
    <div [class]="box()">
      <textarea
        #field
        rows="4"
        class="type-body block w-full resize-none bg-transparent text-ink-1 outline-none read-only:text-ink-2"
        [id]="id"
        [attr.aria-invalid]="error() ? 'true' : null"
        [attr.aria-describedby]="description()"
        [readOnly]="fixed()"
        [value]="value()"
        (input)="value.set(field.value)"
      ></textarea>
    </div>
    <div class="flex flex-wrap justify-between gap-x-4 gap-y-1 px-1">
      @if (hint()) {
        <p class="type-caption min-w-0 wrap-break-word text-ink-2" [id]="hintId">{{ hint() }}</p>
      }
      @if (count()) {
        <p class="type-caption ml-auto text-ink-2" data-part="count">{{ count() }}</p>
      }
    </div>
    <div aria-live="polite">
      @if (error()) {
        <p class="type-body flex gap-3 px-1 text-ink-1">
          <rt-icon name="circle-alert" />
          <span class="min-w-0 wrap-break-word" [id]="errorId">{{ error() }}</span>
        </p>
      }
    </div>
  `,
})
export class RtTextAreaComponent {
  readonly label = input.required<string>()
  readonly value = model('')
  /** Who reads what is written here. */
  readonly hint = input<string>()
  /** "71 de 1000". Not announced with every letter. */
  readonly count = input<string>()
  /** What is wrong with the text and what to do about it. */
  readonly error = input<string>()
  /** While it is on its way: it can be read and not changed, and keeps the focus. */
  readonly fixed = input(false)

  protected readonly id = `rt-text-area-${++created}`
  protected readonly hintId = `${this.id}-hint`
  protected readonly errorId = `${this.id}-error`
  protected readonly description = computed(
    () =>
      [this.hint() && this.hintId, this.error() && this.errorId].filter(Boolean).join(' ') || null
  )
  protected readonly box = computed(
    () =>
      'ring-field rounded-md bg-surface-1 px-4 py-3 ' +
      (this.error() ? 'border-2 border-ink-1' : 'border border-hairline-strong')
  )
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field')

  focus(): void {
    this.field().nativeElement.focus()
  }
}
