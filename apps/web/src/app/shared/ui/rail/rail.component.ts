import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { RouterLink, RouterLinkActive } from '@angular/router'
import { destinationMatch, type Destination } from '../destination/destination'
import { RtIconComponent } from '../icon/icon.component'

/**
 * A row of 68px where the rail is wide; where it is narrow, the icon over its label. There
 * a long word breaks, and the rail scrolls when its rows are taller than the window.
 */
const ROW =
  'ring-inside flex min-h-17 min-w-0 cursor-pointer items-center gap-3 rounded-md px-2 py-2 ' +
  'transition-colors max-wide:flex-col max-wide:justify-center max-wide:gap-1 max-wide:px-0 ' +
  'max-wide:text-center'
const IDLE = 'text-ink-1 hover:bg-surface-2'
/** Three cues: the wash, the accent and the weight. */
const CURRENT = 'bg-accent-soft font-bold text-accent'

/**
 * The destinations of the app at the left of a desktop: the name of the tree, a row for
 * each destination with its icon in a circle, its label and the question it answers, and
 * at the foot what is projected and one quiet line. Where the frame gives it 88px only
 * (below the `wide` breakpoint) each row is the icon over the label, and the name of the
 * tree and the questions are for a screen reader alone.
 *
 * The current destination is `aria-current="page"` and stays so on every page under it.
 */
@Component({
  selector: 'rt-rail',
  imports: [RouterLink, RouterLinkActive, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // Narrow, the rows reach almost from edge to edge: "Apellidos" is one line in 84px.
    class: 'flex min-h-full flex-col gap-4 rounded-r-xl bg-surface-1 px-0.5 py-5 wide:px-2.5',
  },
  template: `
    <p class="flex flex-col px-3.5 max-wide:sr-only" data-testid="rail.tree">
      <span class="type-caption text-ink-2">{{ treeLabel() }}</span>&ngsp;
      <span class="type-name wrap-anywhere text-ink-1">{{ treeName() }}</span>
    </p>
    <nav class="flex flex-col gap-1" data-tour="places" [attr.aria-label]="label()">
      @for (item of items(); track item.id) {
        <a
          #link="routerLinkActive"
          [class]="link.isActive ? current : idle"
          [routerLink]="item.path"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="match(item)"
          [attr.data-testid]="'rail.' + item.id"
        >
          <span
            [class]="
              'flex size-11 shrink-0 items-center justify-center rounded-full ' +
              (link.isActive ? 'bg-surface-0' : 'bg-warm-soft')
            "
          >
            <rt-icon [name]="item.icon" />
          </span>
          <span class="flex max-w-full min-w-0 flex-col">
            <span
              [class]="
                'type-label wrap-anywhere hyphens-auto ' + (link.isActive ? 'font-bold' : '')
              "
              >{{ item.label }}</span>&ngsp;
            @if (item.question) {
              <span class="type-caption wrap-anywhere text-ink-2 max-wide:sr-only">{{
                item.question
              }}</span>
            }
          </span>
        </a>
      }
    </nav>
    <div class="mt-auto flex flex-col gap-2 px-3.5 max-wide:items-center max-wide:px-0">
      <ng-content />
      @if (note(); as note) {
        <p class="type-caption flex items-center gap-2 text-ink-2" data-testid="rail.note">
          <rt-icon name="lock" />
          <span class="wrap-anywhere max-wide:sr-only">{{ note }}</span>
        </p>
      }
    </div>
  `,
})
export class RtRailComponent {
  /** Name of the landmark. */
  readonly label = input.required<string>()
  /** Over the name of the tree: "El árbol de la familia". */
  readonly treeLabel = input.required<string>()
  readonly treeName = input.required<string>()
  readonly items = input.required<readonly Destination[]>()
  /** The quiet line at the foot: who can see the tree. */
  readonly note = input<string>()

  protected readonly current = `${ROW} ${CURRENT}`
  protected readonly idle = `${ROW} ${IDLE}`
  protected readonly match = destinationMatch
}
