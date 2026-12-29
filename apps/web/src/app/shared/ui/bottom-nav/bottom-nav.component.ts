import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import { destinationMatch, type Destination } from '../destination/destination'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A pill of 62px in a bar of 68px. Five of them share a phone of 360px, so a pill has 3px
 * at its sides and no more. Each takes a fifth, or what its words need in one line: when large
 * text leaves no room for the five, those that do not fit go to a row under the others, and
 * no word is ever cut in two. Its 62px do not grow with the text: the words do.
 */
const PILL =
  'type-caption ring-inside flex min-h-[62px] min-w-max flex-1 cursor-pointer flex-col items-center ' +
  'justify-center gap-0.5 rounded-md px-[3px] py-[4px] text-center transition-colors'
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
    <nav class="flex flex-wrap px-0.5 py-0.75" [attr.aria-label]="label()">
      @for (item of items(); track item.id) {
        <a
          #link="routerLinkActive"
          [class]="link.isActive ? current : idle"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="match(item)"
          [attr.data-testid]="'nav.' + item.id"
        >
          <rt-icon [name]="item.icon" />
          <span>{{ item.label }}</span>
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
  protected readonly match = destinationMatch
}
