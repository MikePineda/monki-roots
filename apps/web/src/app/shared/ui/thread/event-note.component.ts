import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import type { CenturyStep } from '../century/century-fill'
import { RtCenturyRulerComponent } from './century-ruler.component'

/** What happened in the world between two persons of an `rt-thread`: an open diamond on the ruler. */
@Component({
  selector: 'rt-event-note',
  imports: [RtCenturyRulerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'type-label relative block py-2 pl-[6.75rem] wrap-anywhere text-ink-2' },
  template: `
    <rt-century-ruler [branch]="branch()" [century]="century()" [legendary]="legendary()" />
    <svg
      class="absolute top-[0.625rem] left-[2.8125rem] size-[1rem] fill-surface-0 stroke-ink-1"
      viewBox="0 0 16 16"
      stroke-width="1.6"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 1 15 8 8 15 1 8Z" />
    </svg>
    <span class="font-semibold tabular-nums">{{ year() }}</span> · {{ text() }}
  `,
})
export class RtEventNoteComponent {
  readonly year = input.required<string>()
  readonly text = input.required<string>()
  /** The three below continue the row before. */
  readonly branch = input.required<BranchSlot>()
  readonly century = input<CenturyStep | null>(null)
  readonly legendary = input(false)
}
