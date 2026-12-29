import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { RtPopoverTriggerDirective } from '../popover/popover-trigger.directive'
import { RtPopoverComponent } from '../popover/popover.component'

/**
 * "Más opciones": one pill of 48px in the same corner of every page, and what it opens.
 * Nothing in it is needed to read the page; what a page used to scatter over itself is
 * here once: how it is coloured, which branch, its size, the whole screen, "Compartir",
 * how to read it.
 *
 * It is an `rt-popover`: on a desktop it hangs under the pill, 400px wide, from its right
 * edge; on a phone it stands in the page under the row of the pill, as wide as the page.
 * A page with nothing to offer does not show it at all.
 */
@Component({
  selector: 'rt-more-options',
  imports: [RtIconComponent, RtPopoverComponent, RtPopoverTriggerDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'max-desktop:contents' },
  template: `
    <rt-popover class="max-desktop:contents" align="end" [label]="label()" [(open)]="open">
      <button
        #pill
        rtPopoverTrigger
        type="button"
        data-testid="moreOptions.open"
        class="type-label inline-flex min-h-(--target) shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-hairline-strong bg-surface-0 px-4 py-1 text-accent transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-hover active:text-accent-pressed"
      >
        <rt-icon name="ellipsis" />
        {{ label() }}
      </button>
      <ng-content />
    </rt-popover>
  `,
})
export class RtMoreOptionsComponent {
  /** What the pill says, and the name of what it opens. */
  readonly label = input.required<string>()
  readonly open = model(false)

  private readonly pill = viewChild.required<ElementRef<HTMLElement>>('pill')

  /** For what closes it from inside and opens something else: the focus has to stay somewhere. */
  focus(): void {
    this.pill().nativeElement.focus()
  }
}
