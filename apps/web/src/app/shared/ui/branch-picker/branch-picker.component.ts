import { ChangeDetectionStrategy, Component, computed, input, model, signal } from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RtIconComponent } from '../icon/icon.component'

/** One of the four grandparents, as something to choose. */
export interface BranchOption<T extends string = string> {
  value: T
  /** The name of the grandparent, or the relation when nobody knows it. */
  label: string
  /** How far the branch goes: "76 generaciones". */
  detail?: string
  branch: BranchSlot
  /** Shown, but there is nothing to see there; say why in `detail`. */
  disabled?: boolean
}

const TINTS: Record<BranchSlot, string> = {
  1: 'bg-branch-1-soft',
  2: 'bg-branch-2-soft',
  3: 'bg-branch-3-soft',
  4: 'bg-branch-4-soft',
}

/** A tile of 56px on the tint of its branch; the chosen one has an edge of ink. */
const TILE =
  'ring-inside flex min-h-(--control) min-w-0 cursor-pointer items-center gap-2 rounded-md border-2 ' +
  'px-3 py-1 text-left text-ink-1 transition-colors disabled:cursor-default disabled:border-dashed ' +
  'disabled:border-hairline-strong disabled:bg-surface-2 disabled:text-ink-3'

let created = 0

/**
 * Which of the four grandparents a page is about.
 *
 * - A phone: one pill on the tint of the chosen branch, with its marker, a sentence
 *   (`summary`: "Por Yortu · 76 generaciones") and a chevron. It opens the four, one under
 *   the other, and choosing one closes them again.
 * - A desktop: the four side by side as tiles of 56px on their tints.
 *
 * The chosen one has an edge of ink and says so (`aria-pressed`): colour is never the only
 * cue, as each has the marker of its branch and its name. The page remembers the choice
 * from one page to the next; this only shows it.
 */
@Component({
  selector: 'rt-branch-picker',
  imports: [RtBranchMarkerComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'flex min-w-0 flex-col gap-2', '[attr.data-testid]': 'testId()' },
  template: `
    @if (chosen(); as chosen) {
      <button
        type="button"
        [class]="
          'type-label ring-inside flex min-h-(--target) cursor-pointer items-center gap-2 self-start ' +
          'rounded-full px-4 py-1 text-left text-ink-1 desktop:hidden ' +
          tints[chosen.branch]
        "
        [attr.aria-expanded]="open()"
        [attr.aria-controls]="groupId"
        [attr.data-testid]="testId() ? testId() + '.open' : null"
        (click)="open.set(!open())"
      >
        <rt-branch-marker [slot]="chosen.branch" />
        <span class="min-w-0 wrap-anywhere">{{ summary() ?? chosen.label }}</span>
        <rt-icon [name]="open() ? 'chevron-up' : 'chevron-down'" />
      </button>
    }
    <div
      role="group"
      [id]="groupId"
      [attr.aria-label]="label()"
      [class]="
        (open() || !chosen() ? 'grid' : 'hidden') + ' gap-2 desktop:grid desktop:grid-cols-4'
      "
    >
      @for (option of options(); track option.value) {
        <button
          type="button"
          [class]="classes(option)"
          [disabled]="option.disabled ?? false"
          [attr.aria-pressed]="option.value === value()"
          [attr.data-testid]="testId() ? testId() + '.' + option.value : null"
          (click)="choose(option.value)"
        >
          <rt-branch-marker [slot]="option.branch" />
          <span class="flex min-w-0 flex-col">
            <span
              [class]="
                'type-label wrap-anywhere hyphens-auto ' +
                (option.value === value() ? 'font-bold' : '')
              "
              >{{ option.label }}</span>&ngsp;
            @if (option.detail) {
              <span
                [class]="
                  'type-caption wrap-anywhere ' + (option.disabled ? 'text-ink-3' : 'text-ink-2')
                "
                >{{ option.detail }}</span
              >
            }
          </span>
        </button>
      }
    </div>
  `,
})
export class RtBranchPickerComponent<T extends string = string> {
  /** What is being chosen: the name of the group. */
  readonly label = input.required<string>()
  readonly options = input.required<readonly BranchOption<T>[]>()
  /** `null` while no branch is chosen: then the four are shown on a phone as well. */
  readonly value = model.required<T | null>()
  /** What the pill of a phone says of the chosen one. Without it, its label. */
  readonly summary = input<string>()
  /** Test id of the picker; each option adds its value, the pill `open`. */
  readonly testId = input<string>()

  protected readonly open = signal(false)
  protected readonly groupId = `rt-branch-picker-${++created}`
  protected readonly tints = TINTS
  protected readonly chosen = computed(
    () => this.options().find((option) => option.value === this.value()) ?? null
  )

  protected classes(option: BranchOption<T>): string {
    const edge = option.value === this.value() ? 'border-ink-1' : 'border-transparent'
    return `${TILE} ${TINTS[option.branch]} ${edge}`
  }

  protected choose(value: T): void {
    this.open.set(false)
    this.value.set(value)
  }
}
