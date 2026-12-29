import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/**
 * A sentence, a line of real progress when it is known, and still blocks with the corners of
 * what they stand for: the faces and the two lines of three rows of people. Nothing moves,
 * so reduced motion needs no other version. For a wait under 300ms, show nothing.
 */
@Component({
  selector: 'rt-loading-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <p class="type-label wrap-anywhere text-ink-2" role="status">{{ label() }}</p>
    @if (percent() !== null) {
      <div
        class="h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        [attr.aria-label]="label()"
        [attr.aria-valuenow]="percent()"
      >
        <div class="h-full rounded-full bg-ink-2" [style.width.%]="percent()"></div>
      </div>
    }
    <div class="flex flex-col gap-4" aria-hidden="true">
      @for (width of rows; track $index) {
        <div class="flex items-center gap-3">
          <div class="size-11 shrink-0 rounded-full bg-surface-2"></div>
          <div class="flex min-w-0 flex-1 flex-col gap-2">
            <div [class]="'h-5 rounded-sm bg-surface-2 ' + width"></div>
            <div class="h-4 w-5/12 rounded-sm bg-surface-2"></div>
          </div>
        </div>
      }
    </div>
  `,
})
export class RtLoadingStateComponent {
  readonly label = input.required<string>()
  /** Share done, 0 to 1. Leave it out when it is not known. */
  readonly progress = input<number>()

  /** How long the name of each row is. */
  protected readonly rows = ['w-9/12', 'w-11/12', 'w-7/12']

  protected readonly percent = computed(() => {
    const progress = this.progress()
    return progress === undefined ? null : Math.round(Math.min(1, Math.max(0, progress)) * 100)
  })
}
