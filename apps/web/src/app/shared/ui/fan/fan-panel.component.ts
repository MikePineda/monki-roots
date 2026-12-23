import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'

/**
 * Who is selected in an `rt-fan`, inside an `rt-fan-dock`. The content is what can be done: the steps to their
 * relatives (`<button rt-button rtFanStep>`) and the ways on.
 */
@Component({
  selector: 'rt-fan-panel',
  imports: [RtBranchMarkerComponent, RtIconComponent, RtPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class':
      'block max-h-[60dvh] ' +
      'overflow-y-auto border-t-3 border-accent bg-surface-1 px-4 pt-2 pb-3 text-ink-1',
    'role': 'group',
    '[attr.aria-label]': 'label()',
  },
  template: `
    <div class="flex items-start gap-3">
      @if (branch(); as slot) {
        <rt-branch-marker class="pt-2.5" [slot]="slot" />
      }
      <div class="min-w-0 flex-1 wrap-anywhere" aria-live="polite">
        <div
          [class]="legendary() ? 'type-name-legendary text-ink-2' : 'type-title'"
          role="heading"
          aria-level="2"
        >
          {{ name() }}
        </div>
        @for (line of lines(); track $index) {
          <p class="type-year text-ink-2">{{ line }}</p>
        }
      </div>
      @if (portrait(); as portrait) {
        <rt-portrait class="mt-1" size="medium" alt="" [source]="portrait" />
      }
      <button
        type="button"
        data-testid="fan.close"
        class="-mt-2 -mr-3 flex size-(--target) shrink-0 cursor-pointer items-center justify-center text-accent hover:text-accent-hover active:text-accent-pressed"
        (click)="dismiss.emit()"
      >
        <rt-icon name="x" [label]="closeLabel()" />
      </button>
    </div>
    <div class="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(6rem,100%),1fr))] gap-2">
      <ng-content select="[rtFanStep]" />
    </div>
    <div class="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(9rem,100%),1fr))] gap-2">
      <ng-content />
    </div>
  `,
})
export class RtFanPanelComponent {
  /** What this is: "The selected person". */
  readonly label = input.required<string>()
  readonly name = input.required<string>()
  /** Years and place, what they are to the reader, the value of the colour. */
  readonly lines = input<readonly string[]>([])
  readonly portrait = input<PortraitSource>()
  readonly closeLabel = input.required<string>()
  readonly branch = input<BranchSlot | null>(null)
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  readonly dismiss = output<void>()
}
