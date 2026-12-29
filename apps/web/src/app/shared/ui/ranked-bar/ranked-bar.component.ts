import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RtCountryMarkComponent } from '../journey/country-mark.component'
import type { CountryTone } from '../journey/country-tones'
import { RtIconComponent } from '../icon/icon.component'

const ROW =
  'ring-inside flex min-h-(--row) w-full cursor-pointer items-center gap-3 py-2 text-left ' +
  'text-ink-1 transition-colors'

/**
 * One line of a ranking of anything but people, on a `<button>`: its name, its
 * number and a bar against the largest. `selected` has four cues, as `rt-ranked-line`.
 */
@Component({
  selector: 'button[rt-ranked-bar]',
  imports: [RtCountryMarkComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.aria-pressed]': 'selected()' },
  template: `
    <span class="min-w-0 flex-1">
      <span class="flex flex-wrap items-baseline justify-between gap-x-3">
        <span class="type-body-strong max-w-full wrap-break-word">
          @if (country(); as tone) {
            <rt-country-mark class="mr-1.5" [tone]="tone" />
          }
          {{ name() }}</span
        >
        <span class="type-year shrink-0">{{ value() }}</span>
      </span>
      <span
        data-bar
        aria-hidden="true"
        class="mt-1 block h-1.5 min-w-0.5 rounded-r-sm bg-ramp-4"
        [style.width.%]="width()"
      ></span>
      @if (note()) {
        <span class="type-caption mt-1 block wrap-break-word text-ink-2">{{ note() }}</span>
      }
    </span>
    <rt-icon class="text-accent" [name]="selected() ? 'check' : 'chevron-right'" />
  `,
})
export class RtRankedBarComponent {
  readonly name = input.required<string>()
  readonly value = input.required<string>()
  /** Against the largest of the list, 0 to 1. */
  readonly share = input.required<number>()
  /** What the number does not say. */
  readonly note = input<string>()
  readonly selected = input(false)
  /** The colour of a country on the page, before its name: the list is then its legend. */
  readonly country = input<CountryTone>()

  protected readonly width = computed(() => Math.min(1, Math.max(0, this.share())) * 100)
  protected readonly classes = computed(
    () => `${ROW} ${this.selected() ? 'line-selected bg-accent-soft px-2' : 'hover:bg-surface-2'}`
  )
}
