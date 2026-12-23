import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BranchSlot } from '../branch/branch'
import { BRANCH_FILLS } from '../branch/branch-fill'
import type { CenturyStep } from '../century/century-fill'
import { RtIconComponent } from '../icon/icon.component'
import { RtCenturyRulerComponent, type ThreadStretch } from './century-ruler.component'

const NODE = 'absolute top-[0.84375rem] left-[4.8125rem] size-[0.9375rem] rounded-full '

/**
 * One person of an `rt-thread`. What comes before the person goes inside, in
 * this order: an `<rt-event-note>` and the `<rt-legend-marker>`, so the list
 * has as many items as persons.
 *
 * With a `link` the whole row leads to the person; without one it is plain
 * text that nobody can press or focus.
 */
@Component({
  selector: 'li[rt-thread-row]',
  imports: [NgTemplateOutlet, RouterLink, RtCenturyRulerComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ng-content select="rt-event-note" />
    <div class="pb-2 empty:hidden"><ng-content select="rt-legend-marker" /></div>
    <div class="relative min-h-(--row)">
      <rt-century-ruler
        [branch]="branch()"
        [century]="century()"
        [mark]="mark()"
        [legendary]="legendary()"
        [stretch]="stretch()"
      />
      <span aria-hidden="true" [class]="nodeClasses()"></span>
      @if (link(); as link) {
        <a
          class="ring-inside flex items-center gap-2 pl-[6.75rem] transition-colors hover:bg-surface-2"
          [routerLink]="link"
        >
          <ng-container [ngTemplateOutlet]="person" />
          <rt-icon class="text-accent" name="chevron-right" />
        </a>
      } @else {
        <div class="flex pl-[6.75rem]"><ng-container [ngTemplateOutlet]="person" /></div>
      }
    </div>
    <ng-template #person>
      <span class="min-w-0 flex-1 py-[0.5rem] wrap-anywhere">
        <span [class]="nameClasses()">{{ name() }}</span>
        <span class="type-year block text-ink-2">{{ detail() }}</span>
        @if (note()) {
          <span class="type-caption block text-ink-3">{{ note() }}</span>
        }
      </span>
    </ng-template>
  `,
})
export class RtThreadRowComponent {
  readonly name = input.required<string>()
  /** Years and place. */
  readonly detail = input.required<string>()
  /** A quiet third line, such as the generation. */
  readonly note = input<string>()
  /** The branch the thread climbs. Its name is told once, above the thread. */
  readonly branch = input.required<BranchSlot>()
  readonly century = input<CenturyStep | null>(null)
  /** Name of the century, in the row where the line enters it. */
  readonly mark = input<string | null>(null)
  readonly stretch = input<ThreadStretch>('through')
  /** The person everything is seen from. */
  readonly origin = input(false)
  /** Past the legendary line: hollow node, italic name, dashed lines. */
  readonly legendary = input(false)
  readonly link = input<string>()

  protected readonly nameClasses = computed(
    () =>
      `block hyphens-auto ${this.legendary() ? 'type-name-legendary text-ink-2' : 'type-name text-ink-1'}`
  )
  protected readonly nodeClasses = computed(
    () =>
      NODE +
      (this.legendary()
        ? 'border-2 border-dashed border-ink-3 bg-surface-0'
        : `border-3 border-surface-0 ${this.origin() ? 'bg-ink-1' : BRANCH_FILLS[this.branch()]}`)
  )
}
