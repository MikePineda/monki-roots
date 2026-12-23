import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import type { IconName } from '../icon/icon-names'
import { RtIconComponent } from '../icon/icon.component'

export interface NavItem {
  path: string
  label: string
  icon: IconName
}

/** The main destinations, always with words. The current one is `aria-current="page"`. */
@Component({
  selector: 'rt-bottom-nav',
  imports: [RouterLink, RouterLinkActive, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block border-t border-hairline-strong bg-surface-0 pb-[env(safe-area-inset-bottom)]',
  },
  template: `
    <nav class="grid auto-cols-fr grid-flow-col" [attr.aria-label]="label()">
      @for (item of items(); track item.path) {
        <a
          class="type-caption ring-inside -mt-px flex min-h-(--nav) min-w-0 flex-col items-center justify-center gap-1 border-t-3 border-transparent text-center text-ink-3 transition-colors hover:text-accent-hover aria-[current=page]:border-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: item.path === '/' }"
        >
          <rt-icon [name]="item.icon" />
          {{ item.label }}
        </a>
      }
    </nav>
  `,
})
export class RtBottomNavComponent {
  /** Name of the landmark. */
  readonly label = input.required<string>()
  readonly items = input.required<readonly NavItem[]>()
}
