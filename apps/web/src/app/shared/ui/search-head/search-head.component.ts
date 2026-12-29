import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core'
import { RtButtonComponent } from '../button/button.component'
import { onSlashKey } from '../keyboard/slash-key'

/**
 * The head of the page that searches. On a phone it stands in place of the top line: the
 * field (the content, an `rt-text-field`) and "Cancelar", over the answers and the
 * keyboard; the title is only read aloud. A desktop shows the title and the field, and its
 * rail and its top line are the way out.
 *
 * It is as wide as the page, so that nothing shows beside it while the answers scroll under
 * it, and its field as wide as one column. It stays in sight as long as what holds both does:
 * the answers go beside it in the same parent.
 *
 * With a text so large that the two do not fit side by side, "Cancelar" goes under the
 * field.
 */
@Component({
  selector: 'rt-search-head',
  imports: [RtButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'sticky top-(--frame-top,0px) z-10 -mx-4 block bg-surface-0 px-4 pb-3 ' +
      'max-desktop:pt-[max(--spacing(2),env(safe-area-inset-top))]',
  },
  template: `
    @if (level() === 1) {
      <h1 [class]="title">{{ heading() }}</h1>
    } @else {
      <div role="heading" [class]="title" [attr.aria-level]="level()">{{ heading() }}</div>
    }
    <div class="flex flex-wrap items-end gap-x-2 desktop:max-w-(--column-max)">
      <div class="min-w-0 flex-1 basis-48"><ng-content /></div>
      <span class="mb-1 flex desktop:hidden">
        <button rt-button type="button" variant="text" (click)="cancelled.emit()">
          {{ cancelLabel() }}
        </button>
      </span>
    </div>
  `,
})
export class RtSearchHeadComponent {
  readonly heading = input.required<string>()
  readonly cancelLabel = input.required<string>()
  /** Only where a head is shown inside a page that has its own title, as the kit does. */
  readonly level = input(1)
  /** "Cancelar" was pressed. */
  readonly cancelled = output<void>()

  protected readonly title = 'type-display mb-3 text-ink-1 max-desktop:sr-only'

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    onSlashKey(() => host.querySelector('input')?.focus())
  }
}
