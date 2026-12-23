import { ChangeDetectionStrategy, Component, input } from '@angular/core'

export type StarMark = 'pole' | 'near' | 'far' | 'hollow' | 'double'

export interface StarLegendEntry {
  mark: StarMark
  /** What it means, in words. */
  label: string
}

/** What each mark of an `rt-star-chart` means. */
@Component({
  selector: 'rt-star-legend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      role="list"
      class="grid grid-cols-[repeat(auto-fill,minmax(min(9.5rem,100%),1fr))] gap-x-4 gap-y-1"
      [attr.aria-label]="label()"
    >
      @for (entry of entries(); track entry.mark) {
        <li
          data-testid="stars.legend"
          class="type-label flex min-h-8 min-w-0 items-center gap-2 text-ink-1"
        >
          <svg class="h-5 w-7 shrink-0" viewBox="0 0 28 20" aria-hidden="true" focusable="false">
            @switch (entry.mark) {
              @case ('pole') {
                <circle class="fill-none stroke-ink-1" cx="14" cy="10" r="7" stroke-width="1.5" />
                <circle class="fill-ink-1" cx="14" cy="10" r="3.4" />
              }
              @case ('near') {
                <circle class="fill-ink-1" cx="14" cy="10" r="4.6" />
              }
              @case ('far') {
                <circle class="fill-ink-1" cx="8" cy="12" r="1.2" />
                <circle class="fill-ink-1" cx="14" cy="7" r="1.2" />
                <circle class="fill-ink-1" cx="20" cy="13" r="1.2" />
              }
              @case ('hollow') {
                <circle
                  class="fill-surface-0 stroke-ink-2"
                  cx="14"
                  cy="10"
                  r="4"
                  stroke-width="1.5"
                />
              }
              @case ('double') {
                <path class="stroke-ink-1" d="M5 10h18" stroke-width="1.2" />
                <circle class="fill-ink-1" cx="14" cy="10" r="4" />
              }
            }
          </svg>
          <span class="min-w-0 flex-1 wrap-anywhere">{{ entry.label }}</span>
        </li>
      }
    </ul>
  `,
})
export class RtStarLegendComponent {
  readonly label = input.required<string>()
  readonly entries = input.required<readonly StarLegendEntry[]>()
}
