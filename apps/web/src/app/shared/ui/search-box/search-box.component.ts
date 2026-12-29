import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core'
import { hasWideRail } from '../breakpoint/desktop-width'
import { RtIconComponent } from '../icon/icon.component'
import { RtPopoverComponent } from '../popover/popover.component'

let created = 0

/**
 * The search of the top line of a desktop: a field, and under it a popover of 560px with
 * the answers (the content, an `rt-search-results`) while somebody types. The popover is
 * wider than the field and hangs from its left edge.
 *
 * All of it goes by the keyboard: the arrows go from the field through the answers and back,
 * Enter opens the one with the focus (in the field it asks for all of them, `submitted`) and
 * Escape closes them and stays in the field. The answers are plain links and buttons, so Tab
 * goes through them as well. The keys are said in words, in the field and at the foot.
 */
@Component({
  selector: 'rt-search-box',
  imports: [RtIconComponent, RtPopoverComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'block min-w-0', '(keydown)': 'onKey($event)' },
  template: `
    <rt-popover size="results" [wide]="true" [label]="resultsLabel()" [(open)]="open">
      <!-- A press anywhere in it goes to the field, whose name is only its own. -->
      <label
        rtPopoverAnchor
        class="ring-field flex min-h-11.5 min-w-0 cursor-text items-center gap-2 rounded-full border border-hairline-strong bg-surface-1 px-4 hover:border-accent"
      >
        <rt-icon class="text-accent" name="search" />
        <span class="sr-only" [id]="id">{{ label() }}</span>
        <input
          #field
          type="search"
          class="type-caption min-h-11 min-w-0 flex-1 text-ellipsis bg-transparent text-ink-1 outline-none placeholder:text-ink-2 placeholder:opacity-100 [&::-webkit-search-cancel-button]:hidden"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="search"
          [attr.aria-labelledby]="id"
          [placeholder]="wide() ? label() : shortLabel()"
          [value]="text()"
          (input)="typed(field.value)"
          (focus)="open.set(hasText())"
        />
        @if (open()) {
          <span class="type-caption shrink-0 max-wide:hidden">{{ closeLabel() }}</span>
        } @else if (!hasText()) {
          <span class="type-caption flex shrink-0 items-center gap-1 max-wide:hidden">
            {{ keyLabel() }}
            <kbd class="type-caption rounded-sm border border-hairline-strong px-1.5 text-ink-1"
              >/</kbd
            >
          </span>
        }
      </label>
      <ng-content />
      <p class="type-caption pt-3 text-ink-2">{{ keysLabel() }}</p>
    </rt-popover>
  `,
})
export class RtSearchBoxComponent {
  /** What the field is for, which is also what it says while it is empty and has the room. */
  readonly label = input.required<string>()
  /** What it says instead beside the narrow rail, where the whole would be cut: "Buscar". */
  readonly shortLabel = input.required<string>()
  /** What the popover holds, for whoever cannot see it. */
  readonly resultsLabel = input.required<string>()
  /** The word before the key that goes to the search: "tecla". */
  readonly keyLabel = input.required<string>()
  /** In the field while the answers are open: "Esc para cerrar". */
  readonly closeLabel = input.required<string>()
  /** At the foot of the answers: "↑ ↓ para moverte, Enter para abrir". */
  readonly keysLabel = input.required<string>()
  readonly text = model('')
  readonly open = model(false)
  /** Enter in the field, with what it holds. */
  readonly submitted = output<string>()

  protected readonly wide = hasWideRail()
  protected readonly id = `rt-search-box-${++created}`
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field')
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

  protected hasText(): boolean {
    return this.text().trim() !== ''
  }

  protected typed(text: string): void {
    this.text.set(text)
    this.open.set(this.hasText())
  }

  protected onKey(event: KeyboardEvent): void {
    const field = this.field().nativeElement
    const isInField = event.target === field
    if (event.key === 'Escape' && this.open()) {
      // A browser would empty the field; the popover closes by itself.
      event.preventDefault()
      field.focus()
      this.open.set(false)
    } else if (event.key === 'Enter' && isInField) {
      event.preventDefault()
      this.submitted.emit(field.value)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!this.open()) this.open.set(this.hasText())
      else this.move(event.key === 'ArrowDown' ? 1 : -1)
    }
  }

  /** The field, then every answer, in the order they are seen. */
  private move(step: 1 | -1): void {
    const stops = [
      this.field().nativeElement,
      ...this.host.querySelectorAll<HTMLElement>('[role="group"] :is(a[href], button)'),
    ]
    const at = stops.findIndex((stop) => stop === this.host.ownerDocument.activeElement)
    stops[Math.min(stops.length - 1, Math.max(0, at + step))]?.focus()
  }
}
