import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A measure and its value on one line of an `rt-list` in a card: the label at the left, the
 * value in the serif at the right, or under the label where that would leave it a sliver.
 * Three or four at most. On an `<a>` the row leads to the page behind the fact, and a
 * chevron says so.
 */
@Component({
  selector: '[rt-stat-row]',
  imports: [RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes' },
  template: `
    <span class="type-label min-w-0 flex-1 basis-28 wrap-anywhere">{{ label() }}</span>
    <span class="type-name min-w-0 text-right wrap-anywhere" data-part="value">{{ value() }}</span>
    @if (tappable) {
      <rt-icon class="absolute top-1/2 right-0 -translate-y-1/2 text-accent" name="chevron-right" />
    }
  `,
})
export class RtStatRowComponent {
  readonly label = input.required<string>()
  readonly value = input.required<string>()

  protected readonly tappable = /^(?:a|button)$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName
  )
  protected readonly classes =
    'flex min-h-(--row-setting) w-full flex-wrap content-center items-center gap-x-3 py-2 text-left text-ink-1' +
    (this.tappable
      ? ' ring-inside relative cursor-pointer pr-9 transition-colors hover:bg-surface-2 active:bg-surface-2'
      : '')
}
