import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RIVER_HEIGHT, RIVER_MOUTH, RIVER_WIDTH, riverCourse, type Tributary } from './river-course'

export interface RiverBranch extends Tributary {
  /** Shown over the branch with its marker. */
  name: string
}

/** What a river without names shows: the same for every tree, so it tells nothing. */
const ANY_TREE: readonly Tributary[] = [
  { slot: 1, reach: 1 },
  { slot: 2, reach: 0.55 },
  { slot: 3, reach: 0.45 },
  { slot: 4, reach: 0.2 },
]
const STROKES: Record<BranchSlot, string> = {
  1: 'stroke-branch-1',
  2: 'stroke-branch-2',
  3: 'stroke-branch-3',
  4: 'stroke-branch-4',
}
const COLUMNS: Record<BranchSlot, string> = {
  1: 'col-start-1',
  2: 'col-start-2',
  3: 'col-start-3',
  4: 'col-start-4',
}

/**
 * The tree as a river basin inside the scale border of an old map: the viewer
 * is the mouth and the grandparents are the tributaries. Without `branches`
 * it is a fixed drawing in ink, decoration only.
 */
@Component({
  selector: 'rt-river',
  imports: [RtBranchMarkerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'relative block border border-ink-1 text-ink-1',
    '[attr.role]': "label() ? 'group' : null",
    '[attr.aria-label]': 'label() ?? null',
    '[attr.aria-hidden]': "label() ? null : 'true'",
  },
  template: `
    <svg
      class="block h-1.5 w-full border-b border-ink-1"
      viewBox="0 0 18 1"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path fill="currentColor" [attr.d]="scale" />
    </svg>
    @if (branches(); as named) {
      <ul class="grid grid-cols-4 gap-x-1 px-1 pt-1" role="list">
        @for (branch of named; track branch.slot) {
          <li
            [class]="
              'type-caption row-start-1 flex min-w-0 items-center justify-center gap-1 ' +
              columns[branch.slot]
            "
          >
            <rt-branch-marker [slot]="branch.slot" />
            <span class="min-w-0 wrap-anywhere">{{ branch.name }}</span>
          </li>
        }
      </ul>
    }
    <svg
      class="block w-full"
      fill="none"
      stroke-linecap="round"
      aria-hidden="true"
      [attr.viewBox]="viewBox"
    >
      @for (stroke of strokes(); track $index) {
        <path
          [class]="stroke.slot && branches() ? colours[stroke.slot] : 'stroke-ink-1'"
          [attr.stroke-width]="stroke.width"
          [attr.d]="stroke.path"
        />
      }
      @for (ring of rings; track ring.width) {
        <ellipse
          class="stroke-ink-1"
          [attr.cx]="mouth.x"
          [attr.cy]="mouth.y + 3"
          [attr.rx]="ring.radius"
          [attr.ry]="ring.radius / 3.06"
          [attr.stroke-width]="ring.width"
        />
      }
      <ellipse class="fill-ink-1" rx="8" ry="3" [attr.cx]="mouth.x" [attr.cy]="mouth.y + 3" />
    </svg>
    @if (mouthLabel()) {
      <span class="type-lead absolute bottom-3 left-2/3 italic">{{ mouthLabel() }}</span>
    }
    <svg
      class="block h-1.5 w-full -scale-x-100 border-t border-ink-1"
      viewBox="0 0 18 1"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path fill="currentColor" [attr.d]="scale" />
    </svg>
  `,
})
export class RtRiverComponent {
  /** The known grandparents. Leave it out for the drawing that says nothing. */
  readonly branches = input<readonly RiverBranch[]>()
  /** What the drawing says, for whoever cannot see it. Without it the river is decoration. */
  readonly label = input<string>()
  /** Whose tree it is, beside the mouth. */
  readonly mouthLabel = input<string>()

  protected readonly strokes = computed(() => riverCourse(this.branches() ?? ANY_TREE))
  protected readonly colours = STROKES
  protected readonly columns = COLUMNS
  protected readonly mouth = RIVER_MOUTH
  protected readonly viewBox = `0 0 ${RIVER_WIDTH} ${RIVER_HEIGHT}`
  protected readonly rings = [
    { radius: 13.3, width: 1.2 },
    { radius: 22.8, width: 0.9 },
    { radius: 34.2, width: 0.7 },
    { radius: 47.5, width: 0.5 },
  ]
  /** Nine black marks in eighteen: the scale border of the map. */
  protected readonly scale = Array.from({ length: 9 }, (_, at) => `M${at * 2} 0h1v1h-1z`).join('')
}
