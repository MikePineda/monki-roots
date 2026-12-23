import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  viewChild,
} from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'

/**
 * Who a page is about: name, years and places, how far to trust it (the
 * content: an `rt-note` or an `rt-legend-marker`) and what they are to the
 * reader.
 */
@Component({
  selector: 'rt-person-header',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div class="wrap-anywhere">
      <div #title [class]="nameClasses()" role="heading" [attr.aria-level]="level()">
        {{ name() }}
      </div>
      @for (line of lines(); track $index) {
        <p class="type-year mt-1 text-ink-2">{{ line }}</p>
      }
    </div>
    <ng-content />
    @if (relation()) {
      <p class="type-lead flex gap-3 text-ink-1">
        @if (branch(); as slot) {
          <rt-branch-marker class="pt-2" [slot]="slot" />
        }
        <span class="min-w-0 wrap-anywhere">{{ relation() }}</span>
      </p>
    }
  `,
})
export class RtPersonHeaderComponent {
  readonly name = input.required<string>()
  /** Years and places, one per line. */
  readonly lines = input<readonly string[]>([])
  /** What they are to the reader, as a sentence. */
  readonly relation = input<string>()
  /** The branch the sentence names. */
  readonly branch = input<BranchSlot | null>(null)
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(1)

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly title = viewChild<ElementRef<HTMLElement>>('title')

  protected readonly nameClasses = computed(
    () => `type-display text-balance ${this.legendary() ? 'text-ink-2 italic' : 'text-ink-1'}`
  )

  /** Where the name is on the screen, for an `rt-running-head`. */
  box(): DOMRect {
    return (this.title()?.nativeElement ?? this.host).getBoundingClientRect()
  }
}
