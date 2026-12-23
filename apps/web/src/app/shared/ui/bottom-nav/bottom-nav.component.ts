import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

export interface NavItem {
  path: string
  label: string
  icon: IconName
  /** For a destination whose address begins the address of others. */
  exact?: boolean
}

/** An item that opens something over the page instead of going somewhere. */
export interface NavAction {
  action: string
  label: string
  icon: IconName
  expanded: boolean
}

const ITEM =
  'type-caption ring-inside -mt-px flex min-h-(--nav) min-w-0 cursor-pointer flex-col items-center ' +
  'justify-center gap-1 border-t-3 text-center transition-colors'
const IDLE = 'border-transparent text-ink-3 hover:text-accent-hover'
const SELECTED = 'border-accent font-semibold text-accent'

/**
 * The main destinations, always with words. The current one is
 * `aria-current="page"`; an open action takes the mark from it.
 */
@Component({
  selector: 'rt-bottom-nav',
  imports: [RouterLink, RouterLinkActive, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block border-t border-hairline-strong bg-surface-0 pb-[env(safe-area-inset-bottom)]',
  },
  template: `
    <nav class="grid auto-cols-fr grid-flow-col" [attr.aria-label]="label()">
      @for (item of items(); track item.label) {
        @if ('action' in item) {
          <!-- Safari does not focus a pressed button, and what opens gives the focus back to it. -->
          <button
            #button
            type="button"
            aria-haspopup="dialog"
            [class]="item.expanded ? selected : idle"
            [attr.aria-expanded]="item.expanded"
            [attr.data-testid]="'nav.' + item.action"
            (click)="button.focus(); act.emit(item.action)"
          >
            <rt-icon [name]="item.icon" />
            {{ item.label }}
          </button>
        } @else {
          <a
            #link="routerLinkActive"
            [class]="link.isActive && !expanded() ? selected : idle"
            [routerLink]="item.path"
            routerLinkActive
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.exact ?? item.path === '/' }"
          >
            <rt-icon [name]="item.icon" />
            {{ item.label }}
          </a>
        }
      }
    </nav>
  `,
})
export class RtBottomNavComponent {
  /** Name of the landmark. */
  readonly label = input.required<string>()
  readonly items = input.required<readonly (NavItem | NavAction)[]>()
  /** The `action` of the item that was pressed. */
  readonly act = output<string>()

  protected readonly expanded = computed(() =>
    this.items().some((item) => 'action' in item && item.expanded)
  )
  protected readonly selected = `${ITEM} ${SELECTED}`
  protected readonly idle = `${ITEM} ${IDLE}`
}
