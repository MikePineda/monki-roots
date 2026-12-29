import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'
import { RouterLink } from '@angular/router'
import type { BranchSlot } from '../branch/branch'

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
const PIECE = 'block h-full border-(--life) '
const FILLS = {
  recorded: 'bg-(--life)',
  legendary: 'bg-[repeating-linear-gradient(135deg,var(--life)_0_2px,transparent_2px_5px)]',
}

/**
 * One line of the family, a life in each row on one axis of time, the past on
 * the left. A bar is solid where the year is recorded and an empty dashed
 * outline where it is worked out; a legendary person is hatched. The rule marks
 * one moment across every row. Each row is a link.
 */
@Component({
  selector: 'rt-life-bars',
  imports: [RouterLink],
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
    <div class="relative isolate">
      @if (hasLives()) {
        <div
          class="type-caption relative h-6 border-b border-hairline-strong text-ink-3"
          aria-hidden="true"
        >
          @for (mark of marks(); track mark.at) {
            <span
              class="absolute bottom-1 -translate-x-1/2 whitespace-nowrap"
              [style.left.%]="mark.at * 100"
              >{{ mark.label }}</span
            >
          }
        </div>
      }
      <ol role="list" class="divide-y divide-hairline" [attr.aria-label]="heading()">
        @for (row of rows(); track row.bar.id) {
          <li>
            <a
              data-testid="life.bar"
              class="group ring-inside block min-h-(--target) py-0.5 transition-colors hover:bg-surface-2"
              [routerLink]="row.bar.link"
            >
              <span [class]="row.nameClasses"
                ><span [class]="paper">{{ row.bar.name }}</span></span
              >
              <span class="type-caption block text-ink-2"
                ><span [class]="paper">{{ row.bar.detail }}</span></span
              >
              @if (row.bar.life; as life) {
                <span class="relative block h-2 overflow-hidden" aria-hidden="true">
                  <span
                    data-life
                    class="absolute inset-y-0 flex min-w-1.5"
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
          data-testid="life.rule"
          class="pointer-events-none absolute top-6 bottom-0 w-0.5 -translate-x-1/2 bg-ink-1"
          aria-hidden="true"
          [style.left.%]="rule()! * 100"
        ></span>
      }
    </div>
  `,
})
export class RtLifeBarsComponent {
  readonly heading = input.required<string>()
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(4)
  /** What the rule marks, or what else there is to say about these years. */
  readonly note = input.required<string>()
  readonly bars = input.required<readonly LifeBar[]>()
  readonly branch = input.required<BranchSlot>()
  readonly marks = input.required<readonly AxisMark[]>()
  /** Where the rule stands, 0 to 1; `null` for none. */
  readonly rule = input<number | null>(null)
  /** Only above the first of several. */
  readonly legend = input<LifeBarsLegend | null>(null)

  protected readonly colour = computed(() => `var(--branch-${this.branch()})`)
  /** Keeps the rule from crossing the letters. */
  protected readonly paper =
    'relative z-10 inline-block max-w-full align-top bg-surface-1 pr-1 wrap-anywhere transition-colors ' +
    'group-hover:bg-surface-2'

  protected readonly key = computed(() => {
    const legend = this.legend()
    if (legend === null) return []
    const { recorded, estimated, legendary } = legend
    const sample = 'inline-block h-3 w-6 border border-(--life) '
    return [
      { label: recorded, class: `${sample}${FILLS.recorded}` },
      { label: estimated, class: `${sample}border-dashed` },
      ...(legendary === null ? [] : [{ label: legendary, class: `${sample}${FILLS.legendary}` }]),
    ]
  })

  protected readonly hasLives = computed(() => this.bars().some(({ life }) => life !== null))

  protected readonly rows = computed(() =>
    this.bars().map((bar) => ({
      bar,
      nameClasses: `type-body-strong block ${bar.legendary ? 'text-ink-2 italic' : 'text-ink-1'}`,
      pieces: piecesOf(bar),
    }))
  )
}

function piecesOf({ life, legendary }: LifeBar) {
  if (life === null) return []
  const { startIsEstimate, endIsEstimate } = life
  const piece = (isGuess: boolean, share: number, edges = 'border') => ({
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
  const known = piece(false, 1 - GUESSED_SHARE)
  return startIsEstimate
    ? [piece(true, GUESSED_SHARE, 'border border-r-0'), known]
    : [known, piece(true, GUESSED_SHARE, 'border border-l-0')]
}
