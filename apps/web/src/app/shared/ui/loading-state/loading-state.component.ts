import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/**
 * A sentence, a line of real progress when it is known, and still blocks in
 * the shape of the content. Nothing moves, so reduced motion needs no other
 * version. For a wait under 300ms, show nothing.
 */
@Component({
  selector: 'rt-loading-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <p class="type-label wrap-anywhere text-ink-2" role="status">{{ label() }}</p>
    @if (percent() !== null) {
      <div
        class="h-1 bg-surface-2"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        [attr.aria-label]="label()"
        [attr.aria-valuenow]="percent()"
      >
        <div class="h-full bg-ink-1" [style.width.%]="percent()"></div>
      </div>
    }
    <div class="flex flex-col gap-4" aria-hidden="true">
      <div class="h-6 w-7/12 bg-surface-2"></div>
      <div class="h-4 w-11/12 bg-surface-2"></div>
      <div class="h-6 w-5/12 bg-surface-2"></div>
      <div class="h-4 w-9/12 bg-surface-2"></div>
    </div>
  `,
})
export class RtLoadingStateComponent {
  readonly label = input.required<string>()
  /** Share done, 0 to 1. Leave it out when it is not known. */
  readonly progress = input<number>()

  protected readonly percent = computed(() => {
    const progress = this.progress()
    return progress === undefined ? null : Math.round(Math.min(1, Math.max(0, progress)) * 100)
  })
}
