import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { RtIconComponent } from '../icon/icon.component'

let created = 0

/**
 * "Cómo leer esta página": what the marks of a page mean, in three short sentences on the
 * warm wash. On a phone it is a row that opens; on a desktop it is always open, at the top
 * of the side column.
 */
@Component({
  selector: 'rt-how-to-read',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block rounded-md bg-warm-soft px-4 text-ink-1' },
  template: `
    <div role="heading" [attr.aria-level]="level()">
      @if (desktop()) {
        <span class="type-body-strong flex items-center gap-3 pt-4 pb-1">
          <rt-icon name="circle-help" />
          <span class="min-w-0 flex-1 wrap-break-word">{{ heading() }}</span>
        </span>
      } @else {
        <button
          type="button"
          class="type-body-strong ring-inside flex min-h-(--row-setting) w-full cursor-pointer items-center gap-3 py-2 text-left"
          [attr.aria-expanded]="open()"
          [attr.aria-controls]="textId"
          (click)="open.set(!open())"
        >
          <rt-icon name="circle-help" />
          <span class="min-w-0 flex-1 wrap-break-word">{{ heading() }}</span>
          <rt-icon class="text-accent" [name]="open() ? 'chevron-up' : 'chevron-down'" />
        </button>
      }
    </div>
    <ul role="list" [id]="textId" [class]="listClasses()">
      @for (sentence of sentences(); track sentence) {
        <li class="wrap-break-word">{{ sentence }}</li>
      }
    </ul>
  `,
})
export class RtHowToReadComponent {
  readonly heading = input.required<string>()
  /** Three at most, each one mark of the page. */
  readonly sentences = input.required<readonly string[]>()
  readonly level = input(2)
  /** On a phone; a desktop always shows it. */
  readonly open = model(false)

  protected readonly desktop = isDesktopWide()
  protected readonly textId = `rt-how-to-read-${++created}`
  protected readonly listClasses = computed(
    () => 'type-year flex-col gap-2 pb-4 ' + (this.desktop() || this.open() ? 'flex' : 'hidden')
  )
}
