import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BranchSlot } from '../branch/branch'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'

export interface LifeBar {
  id: string
  name: string
  /** The years and whatever else places the person. */
  detail: string
  /** `null` for somebody without a page: the name is then plain. */
  link: string | null
  /** Positions on the axis, 0 to 1; `null` draws no bar. */
  life: {
    start: number
    end: number
    startIsEstimate: boolean
    endIsEstimate: boolean
  } | null
  /** Hatched, with the name in italics. Say it in `detail` too. */
  legendary: boolean
  /** Their own, where the lives are of several branches; `null` for more than one. */
  branch?: BranchSlot | null
  /** Before the name, on a desktop. */
  face?: Face
}

export interface AxisMark {
  /** Position on the axis, 0 to 1. */
  at: number
  label: string
}

/** What each way of drawing means; `null` leaves it out. */
export interface LifeBarsLegend {
  recorded: string
  estimated: string
  legendary: string | null
}

/** Of a bar with one estimated end, how much of it is drawn as a guess. */
const GUESSED_SHARE = 0.35
/** Nearer than this to the rule, the label of the axis gives way to the year. */
const RULE_ROOM = 0.18
const PIECE = 'block h-full border-(--life) '
const FILLS = {
  recorded: 'bg-(--life)',
  legendary: 'bg-[repeating-linear-gradient(135deg,var(--life)_0_2px,transparent_2px_5px)]',
}

/**
 * One line of the family, a life in each row on one axis of time, the past on
 * the left. A bar is solid where the year is recorded and an empty dashed
 * outline where it is worked out; a legendary person is hatched. The rule marks
 * one moment across every row, and may say it (`ruleLabel`). Each row is a link.
 *
 * On a phone the bar stands under the name; on a desktop the names are a column of their own.
 */
@Component({
  selector: 'rt-life-bars',
  imports: [RouterLink, RtFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'class': 'flex flex-col gap-3', '[style.--life]': 'colour()' },
  template: `
    @if (key().length > 0) {
      <ul role="list" class="type-caption flex flex-wrap gap-x-4 gap-y-1 text-ink-2">
        @for (entry of key(); track entry.class) {
          <li class="flex min-w-0 items-center gap-2">
            <span [class]="'shrink-0 ' + entry.class" aria-hidden="true"></span>
            <span class="min-w-0 wrap-anywhere">{{ entry.label }}</span>
          </li>
        }
      </ul>
    }
    @if (headed()) {
      <div class="flex flex-col">
        <div
          class="type-body-strong wrap-anywhere text-ink-1"
          role="heading"
          [attr.aria-level]="level()"
        >
          {{ heading() }}
        </div>
        <p class="type-caption text-ink-2" data-testid="life.note">{{ note() }}</p>
      </div>
    }
    <div class="relative isolate [--names:0rem] desktop:[--names:17rem]">
      @if (hasLives()) {
        <div
          class="type-caption relative ml-(--names) h-6 border-b border-hairline-strong text-ink-2"
          aria-hidden="true"
        >
          @for (mark of clearMarks(); track mark.at) {
            <span
              class="absolute bottom-1 -translate-x-1/2 whitespace-nowrap"
              [style.left.%]="mark.at * 100"
              >{{ mark.label }}</span
            >
          }
          @if (rule() !== null && ruleLabel()) {
            <span
              class="absolute bottom-1 font-bold whitespace-nowrap text-ink-1"
              [style.left.%]="rule()! * 100"
              [style.transform]="'translateX(-' + rule()! * 100 + '%)'"
              >{{ ruleLabel() }}</span
            >
          }
        </div>
      }
      <ol role="list" class="divide-y divide-hairline" [attr.aria-label]="heading()">
        @for (row of rows(); track row.bar.id) {
          <li>
            <a
              [attr.data-testid]="rowId()"
              [class]="rowClasses"
              [style.--life]="row.colour"
              [routerLink]="row.bar.link"
            >
              <span class="flex min-w-0 items-center gap-3">
                @if (row.bar.face; as face) {
                  <span class="w-9 shrink-0 max-desktop:hidden">
                    <rt-face size="fill" alt="" [face]="face" />
                  </span>
                }
                <span class="min-w-0 flex-1">
                  <span [class]="row.nameClasses"
                    ><span [class]="paper">{{ row.bar.name }}</span></span
                  >
                  <span class="type-caption block text-ink-2"
                    ><span [class]="paper">{{ row.bar.detail }}</span></span
                  >
                </span>
              </span>
              @if (row.bar.life; as life) {
                <span class="relative block h-3" aria-hidden="true">
                  <span
                    data-life
                    class="absolute inset-y-0 flex min-w-3"
                    [style.left.%]="life.start * 100"
                    [style.width.%]="(life.end - life.start) * 100"
                  >
                    @for (piece of row.pieces; track $index) {
                      <span
                        [attr.data-piece]="piece.kind"
                        [class]="piece.class"
                        [style.flex-grow]="piece.share"
                      ></span>
                    }
                  </span>
                </span>
              }
            </a>
          </li>
        }
      </ol>
      @if (rule() !== null) {
        <span
          class="pointer-events-none absolute top-6 right-0 bottom-0 left-(--names)"
          aria-hidden="true"
        >
          <span
            data-testid="life.rule"
            class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink-1"
            [style.left.%]="rule()! * 100"
          ></span>
        </span>
      }
    </div>
  `,
})
export class RtLifeBarsComponent {
  readonly heading = input.required<string>()
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(4)
  /** What the rule marks, or what else there is to say about these years. */
  readonly note = input('')
  /** False where the page has said both: the heading is then the name of the list alone. */
  readonly headed = input(true)
  readonly bars = input.required<readonly LifeBar[]>()
  /** Of every life that does not say its own. */
  readonly branch = input<BranchSlot | null>(null)
  readonly marks = input.required<readonly AxisMark[]>()
  /** Where the rule stands, 0 to 1; `null` for none. */
  readonly rule = input<number | null>(null)
  /** What stands at the top of the rule: the year. */
  readonly ruleLabel = input<string>()
  /** Test id of the rows. */
  readonly rowId = input('life.bar')
  /** Only above the first of several. */
  readonly legend = input<LifeBarsLegend | null>(null)

  protected readonly colour = computed(() => colourOf(this.branch()))
  /** Keeps the rule from crossing the letters. */
  protected readonly paper =
    'relative z-10 inline-block max-w-full align-top bg-surface-1 pr-1 wrap-anywhere transition-colors ' +
    'group-hover:bg-surface-2'

  protected readonly key = computed(() => {
    const legend = this.legend()
    if (legend === null) return []
    const { recorded, estimated, legendary } = legend
    const sample = 'inline-block h-3 w-6 rounded-full border border-(--life) '
    return [
      { label: recorded, class: `${sample}${FILLS.recorded}` },
      { label: estimated, class: `${sample}border-dashed` },
      ...(legendary === null ? [] : [{ label: legendary, class: `${sample}${FILLS.legendary}` }]),
    ]
  })

  protected readonly rowClasses =
    'group ring-inside block min-h-(--target) py-0.5 transition-colors hover:bg-surface-2 ' +
    'desktop:grid desktop:grid-cols-[calc(var(--names)-1rem)_minmax(0,1fr)] desktop:items-center desktop:gap-4'
  /** Without those that the year at the top of the rule would run into. */
  protected readonly clearMarks = computed(() => {
    const rule = this.rule()
    return rule === null || !this.ruleLabel()
      ? this.marks()
      : this.marks().filter(({ at }) => Math.abs(at - rule) > RULE_ROOM)
  })
  protected readonly hasLives = computed(() => this.bars().some(({ life }) => life !== null))

  protected readonly rows = computed(() =>
    this.bars().map((bar) => ({
      bar,
      colour: bar.branch === undefined ? null : colourOf(bar.branch),
      nameClasses: `block ${bar.legendary ? 'type-name-legendary text-ink-2' : 'type-name-row text-ink-1'}`,
      pieces: piecesOf(bar),
    }))
  )
}

/** Several branches, or none: the ink. */
function colourOf(branch: BranchSlot | null): string {
  return branch === null ? 'var(--ink-2)' : `var(--branch-${branch})`
}

function piecesOf({ life, legendary }: LifeBar) {
  if (life === null) return []
  const { startIsEstimate, endIsEstimate } = life
  const piece = (isGuess: boolean, share: number, edges = 'border rounded-full') => ({
    kind: isGuess ? 'estimated' : 'recorded',
    share,
    class:
      PIECE +
      edges +
      (isGuess ? ' border-dashed ' : ' ') +
      (legendary ? FILLS.legendary : isGuess ? '' : FILLS.recorded),
  })
  if (startIsEstimate === endIsEstimate) return [piece(startIsEstimate, 1)]
  // Open where it meets the recorded part: one life, not two boxes.
  const known = piece(
    false,
    1 - GUESSED_SHARE,
    startIsEstimate ? 'border rounded-r-full' : 'border rounded-l-full'
  )
  return startIsEstimate
    ? [piece(true, GUESSED_SHARE, 'border rounded-l-full border-r-0'), known]
    : [known, piece(true, GUESSED_SHARE, 'border rounded-r-full border-l-0')]
}
