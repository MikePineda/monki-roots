import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'
import { RtIconComponent } from '../icon/icon.component'
import { isPressable, type PlacedMark } from './family-tree-sight'
import { fittingName } from './family-tree-sizes'

/** Around the face of the focus, with the paper of the plate between them: no line shows there. */
const RINGS = {
  you: 'ring-2 ring-surface-1 outline-2 outline-offset-2 outline-ink-1',
  focus: 'ring-2 ring-surface-1 outline-3 outline-offset-2 outline-accent',
}
/** A line passes behind the words, and not through them. */
const HALO = 'max-w-full rounded-sm bg-surface-1 px-0.5 wrap-anywhere'
const PRESSED = 'cursor-pointer rounded-md text-ink-1'

/**
 * One place of an `rt-family-tree`: a round face with the name and the years under it;
 * farther away the given name, then only the face, and at last a dot. Without a portrait the
 * face has initials on the tint of the branch, so that a generation is even. Somebody who is
 * drawn in full in another place is a smaller face with an arrow, whatever the zoom is, and
 * whoever is missed in the nearest family is a dashed ring with words under it.
 * Another person can come to the same card, never to the same portrait: it would show the
 * face of the one before until the next one is there.
 *
 * Every mark can be reached with the keyboard. The smallest are no larger than what they
 * draw: a finger reaches them through the stage, which takes the nearest one to it.
 */
@Component({
  selector: 'rt-tree-card',
  imports: [RtFaceComponent, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'absolute flex flex-col',
    '[style.left.px]': 'left()',
    '[style.bottom.px]': '-placed().y',
    '[style.width.px]': 'placed().width',
    '[style.min-height.px]': 'placed().height',
    '[attr.data-size]': 'placed().size',
    '[attr.data-kind]': 'mark().kind',
  },
  template: `
    @switch (look()) {
      @case ('dot') {
        <span
          role="button"
          [class]="dot()"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
        >
          <span class="sr-only">{{ mark().label }}</span>
        </span>
      }
      @case ('mini') {
        <span
          role="button"
          [class]="pressed + ' flex min-h-0 flex-1 items-center' + sought()"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
          [attr.aria-current]="isFocus() || null"
        >
          <span class="sr-only">{{ mark().label }}</span>
          <span [class]="circle()">
            @for (one of [mark()]; track one.id) {
              <rt-face size="fill" [face]="face()" (lost)="lose()" />
            }
          </span>
        </span>
      }
      @case ('missing') {
        <span
          role="img"
          class="flex flex-1 flex-col items-center gap-1 text-center"
          [attr.aria-label]="mark().label"
          [attr.data-mark]="mark().id"
        >
          <span [class]="'flex w-full flex-1 justify-around ' + (isAlone() ? 'items-center' : '')">
            @for (ring of rings(); track ring) {
              <span class="rounded-full bg-surface-1" [style.width.px]="placed().face">
                <rt-face size="fill" [face]="{ missing: true }" />
              </span>
            }
          </span>
          @if (!isAlone()) {
            <span [class]="'type-caption text-ink-2 ' + halo">{{ mark().name }}</span>
          }
        </span>
      }
      @case ('note') {
        <span
          role="img"
          class="type-caption block w-full text-center whitespace-nowrap text-ink-2"
          [attr.aria-label]="mark().label"
          [attr.data-mark]="mark().id"
          >{{ short() }}</span
        >
      }
      @case ('more') {
        <button
          type="button"
          class="flex w-full flex-1 cursor-pointer items-center justify-center rounded-full border border-hairline-strong bg-surface-0 px-1 text-accent transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-hover active:text-accent-pressed"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
        >
          <span class="sr-only">{{ mark().label }}</span>
          <span aria-hidden="true" class="type-caption flex items-center justify-center gap-1">
            <rt-icon name="arrow-up" />
            <span class="wrap-anywhere tabular-nums">{{ short() }}</span>
          </span>
        </button>
      }
      @default {
        <button
          type="button"
          [class]="
            pressed + ' flex w-full flex-1 flex-col items-center gap-1 text-center' + sought()
          "
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
          [attr.aria-current]="isFocus() || null"
        >
          <span class="sr-only">{{ mark().label }}</span>
          <span [class]="circle()" [style.width.px]="placed().face">
            @for (one of [mark()]; track one.id) {
              <rt-face size="fill" [face]="face()" (lost)="lose()" />
            }
          </span>
          <span aria-hidden="true" class="flex w-full min-w-0 flex-col items-center">
            @if (placed().size === 'full') {
              <span [class]="name() + ' ' + halo">{{ mark().name }}</span>
              @for (line of mark().lines; track $index) {
                <span [class]="'type-caption text-ink-2 tabular-nums ' + halo">{{ line }}</span>
              }
            } @else {
              <span
                [class]="
                  'type-caption ' +
                  halo +
                  (mark().legendary ? ' text-ink-2 italic' : ' font-semibold')
                "
                >{{ short() }}</span
              >
              @if (mark().kind === 'reference') {
                <span
                  [class]="
                    'type-caption flex items-center justify-center gap-0.5 text-accent ' + halo
                  "
                >
                  <rt-icon name="arrow-down" />
                  {{ mark().lines[0] }}
                </span>
              }
            }
          </span>
        </button>
      }
    }
    @if (placed().hang > 0) {
      <div class="absolute top-full left-0 w-full">
        @for (action of mark().actions; track action.id) {
          <button
            type="button"
            class="type-caption ring-inside flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-hairline-strong bg-surface-0 px-1 text-accent transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent-hover active:text-accent-pressed"
            [attr.tabindex]="reachable() ? 0 : -1"
            [attr.data-action]="action.id"
            [attr.data-of]="mark().id"
            [attr.aria-label]="action.label + ': ' + mark().name"
          >
            {{ action.label }}
          </button>
        }
      </div>
    }
  `,
})
export class RtTreeCardComponent {
  readonly placed = input.required<PlacedMark>()
  readonly text = input.required<number>()
  readonly isFocus = input(false)
  /** The one that Tab reaches: the arrows go to the others. */
  readonly reachable = input(false)
  /** Just looked for, as the other place of a person. */
  readonly found = input(false)

  protected readonly halo = HALO
  protected readonly pressed = PRESSED
  protected readonly mark = computed(() => this.placed().mark)
  protected readonly left = computed(() => this.placed().x - this.placed().width / 2)
  /** What it is drawn as: the size says it of a person, and the kind of the rest. */
  protected readonly look = computed(() => {
    const [{ kind, missing }, { size }] = [this.mark(), this.placed()]
    if (kind === 'person' || kind === 'reference')
      return size === 'dot' || size === 'mini' ? size : 'card'
    if (missing) return 'missing'
    if (kind === 'more') return isPressable(this.placed()) ? 'more' : 'note'
    return 'note'
  })
  private readonly hasLost = linkedSignal({
    source: () => this.mark().portrait?.src,
    computation: () => false,
  })
  /** Full for whoever has a portrait, which is there to be seen from nearer. */
  protected readonly dot = computed(() => {
    const isFull = this.mark().portrait !== undefined && !this.hasLost()
    return (
      'block w-full flex-1 cursor-pointer rounded-full border border-ink-3 ' +
      (isFull ? 'bg-ink-3' : 'bg-surface-1') +
      this.sought()
    )
  })
  protected readonly face = computed<Face>(() => {
    const { portrait, initials, branch, missing } = this.mark()
    return { portrait, initials, missing, ...(branch && { branch }) }
  })
  /** What is under a line hides it, also inside a dashed ring. The focus has a ring around it. */
  protected readonly circle = computed(() => {
    const ring = !this.isFocus() ? '' : this.mark().you ? RINGS.you : RINGS.focus
    // Over the paper of the name, which comes close to the ring.
    return `relative block w-full shrink-0 rounded-full bg-surface-1 ${ring}`
  })
  /** An `end` stands for both parents. */
  protected readonly rings = computed(() => (this.mark().kind === 'end' ? [0, 1] : [0]))
  /** From afar there is no room for words. */
  protected readonly isAlone = computed(() => this.placed().size === 'mini')
  protected readonly short = computed(() => {
    const { shortNames, name } = this.mark()
    return fittingName(shortNames, this.placed().width, this.text()) || name
  })
  protected readonly name = computed(() =>
    this.mark().legendary ? 'type-name-legendary text-ink-2' : 'type-name-row'
  )
  protected readonly sought = computed(() => (this.found() ? ' outline-3 outline-accent' : ''))

  protected lose(): void {
    this.hasLost.set(true)
  }
}
