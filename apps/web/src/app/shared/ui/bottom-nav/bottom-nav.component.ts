import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import type { Destination } from '../destination/destination'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A pill of 62px in a bar of 68px. Five of them share a phone of 360px, so a pill has no
 * padding at its sides: the longest word ("Apellidos") is one line there. A longer one, or
 * a larger text, breaks rather than touch its neighbour, and the bar grows.
 */
const PILL =
  'type-caption ring-inside flex min-h-15.5 min-w-0 cursor-pointer flex-col items-center ' +
  'justify-center gap-0.5 rounded-md py-1 text-center transition-colors'
const IDLE = 'text-ink-2 hover:text-accent-hover active:text-accent-pressed'
/** Three cues: the wash, the accent and the weight. */
const CURRENT = 'bg-accent-soft font-bold text-accent'

/**
 * The destinations of the app at the foot of a phone, always with words: a bar of paper
 * with round top corners, and a pill for each. The current one is `aria-current="page"`
 * and stays so on every page under it.
 */
@Component({
  selector: 'rt-bottom-nav',
  imports: [RouterLink, RouterLinkActive, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'block rounded-t-lg border-t border-hairline bg-surface-1 pr-[env(safe-area-inset-right)] ' +
      'pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]',
  },
  template: `
    <nav class="grid auto-cols-fr grid-flow-col px-0.5 py-0.75" [attr.aria-label]="label()">
      @for (item of items(); track item.id) {
        <a
          #link="routerLinkActive"
          [class]="link.isActive ? current : idle"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
          [attr.data-testid]="'nav.' + item.id"
        >
          <rt-icon [name]="item.icon" />
          <span class="max-w-full wrap-anywhere hyphens-auto">{{ item.label }}</span>
        </a>
      }
    </nav>
  `,
})
export class RtBottomNavComponent {
  /** Name of the landmark. */
  readonly label = input.required<string>()
  readonly items = input.required<readonly Destination[]>()

  protected readonly current = `${PILL} ${CURRENT}`
  protected readonly idle = `${PILL} ${IDLE}`
}
