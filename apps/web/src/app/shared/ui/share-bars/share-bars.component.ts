import { ChangeDetectionStrategy, Component, input } from '@angular/core'

export interface ShareBar {
  id: string | number
  /** The numbers in words, such as "81 of 128 great-grandparents". */
  label: string
  /** The part that is there, 0 to 1. */
  share: number
}

/**
 * Horizontal bars, each on its own whole: "81 of 128". For values that share
 * one scale use `rt-bar-chart`. The numbers are always written above the bar.
 */
@Component({
  selector: 'rt-share-bars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="flex flex-col gap-3" role="list">
      @for (bar of bars(); track bar.id) {
        <li class="flex flex-col gap-1">
          <span class="type-label wrap-anywhere text-ink-1 tabular-nums">{{ bar.label }}</span>
          <span class="block rounded-r-sm bg-surface-2" aria-hidden="true">
            <span
              data-bar
              [class]="'block h-4.5 rounded-r-sm bg-ink-2 ' + (bar.share > 0 ? 'min-w-0.5' : '')"
              [style.width.%]="bar.share * 100"
            ></span>
          </span>
        </li>
      }
    </ul>
  `,
})
export class RtShareBarsComponent {
  readonly bars = input.required<readonly ShareBar[]>()
}
