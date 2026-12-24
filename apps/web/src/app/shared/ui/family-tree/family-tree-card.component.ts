import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent } from '../portrait/portrait.component'
import { isPressable, type PlacedMark } from './family-tree-sight'
import { FOCUS_FACE, fittingName, hasFocusFace, smallName } from './family-tree-sizes'

/**
 * One place of an `rt-family-tree`: a card of paper with a framed portrait, the name and the
 * years; farther away a short name, then only the frame, and at last a dot. Without a portrait
 * the frame has initials, so that a generation is even. Somebody who is drawn in full in
 * another place is a small card with an arrow, whatever the zoom is.
 * Another person can come to the same card, never to the same portrait: it would show the
 * face of the one before until the next one is there.
 *
 * Every mark can be reached with the keyboard. The smallest are no larger than what they
 * draw: a finger reaches them through the stage, which takes the nearest one to it.
 */
@Component({
  selector: 'rt-tree-card',
  imports: [RtIconComponent, RtPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'absolute flex flex-col justify-end',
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
          [class]="frame() + ' min-h-0 cursor-pointer overflow-hidden'"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
        >
          <span class="sr-only">{{ mark().label }}</span>
          @for (one of [mark()]; track one.id) {
            <rt-portrait
              size="fill"
              alt=""
              [source]="one.portrait ?? null"
              [initials]="one.initials ?? ''"
              (lost)="lose()"
            />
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
          [class]="frame() + ' cursor-pointer justify-center px-0.5 transition-colors'"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
        >
          <span class="sr-only">{{ mark().label }}</span>
          <span
            aria-hidden="true"
            class="type-caption flex items-center justify-center gap-1 text-accent"
          >
            <rt-icon name="arrow-up" />
            <span class="wrap-anywhere tabular-nums">{{
              placed().size === 'full' ? mark().name : short()
            }}</span>
          </span>
        </button>
      }
      @default {
        <button
          type="button"
          [class]="frame() + ' cursor-pointer transition-colors ' + inside()"
          [attr.tabindex]="reachable() ? 0 : -1"
          [attr.data-mark]="mark().id"
          [attr.aria-current]="isFocus() || null"
        >
          <span class="sr-only">{{ mark().label }}</span>
          @for (one of faces(); track one.id) {
            <rt-portrait
              alt=""
              [size]="placed().size !== 'full' ? 'small' : isFocus() ? 'large' : 'medium'"
              [source]="one.portrait ?? null"
              [initials]="one.initials ?? ''"
              (lost)="lose()"
            />
          }
          <span
            aria-hidden="true"
            [class]="'flex min-w-0 flex-col items-center ' + (isFocus() ? 'flex-1' : 'mt-1 w-full')"
          >
            @if (placed().size === 'full') {
              <span [class]="name() + ' w-full wrap-anywhere'">{{ mark().name }}</span>
              @for (line of mark().lines; track $index) {
                <span class="type-caption tabular-nums text-ink-2">{{ line }}</span>
              }
              @if (isFocus()) {
                <span class="type-caption text-accent">{{ openLabel() }}</span>
              }
            } @else {
              <span
                [class]="
                  'type-caption w-full wrap-anywhere ' +
                  (mark().legendary ? 'text-ink-2 italic' : '')
                "
                >{{ small() }}</span
              >
              @if (mark().kind === 'reference') {
                <span class="type-caption flex items-center justify-center gap-0.5 text-accent">
                  <rt-icon name="arrow-down" />
                  {{ mark().lines[0] }}
                </span>
              } @else {
                <span class="type-caption tabular-nums text-ink-2">{{ mark().lines[0] }}</span>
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
            class="type-caption ring-inside flex h-11 w-full cursor-pointer items-center justify-center border-x border-b border-hairline-strong bg-surface-0 px-1 text-accent transition-colors hover:text-accent-hover active:text-accent-pressed"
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
  /** What pressing the focus does. */
  readonly openLabel = input.required<string>()
  /** The one that Tab reaches: the arrows go to the others. */
  readonly reachable = input(false)
  /** Just looked for, as the other place of a person. */
  readonly found = input(false)

  protected readonly mark = computed(() => this.placed().mark)
  protected readonly left = computed(() => this.placed().x - this.placed().width / 2)
  /** What it is drawn as: the size says it of a person, and the kind of the rest. */
  protected readonly look = computed(() => {
    const [{ kind }, { size }] = [this.mark(), this.placed()]
    if (kind === 'person' || kind === 'reference')
      return size === 'dot' || size === 'mini' ? size : 'card'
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
    const sought = this.found() ? ' outline-3 outline-accent' : ''
    return (
      'block w-full flex-1 cursor-pointer rounded-full border border-ink-3 ' +
      (isFull ? 'bg-ink-3' : 'bg-surface-0') +
      sought
    )
  })
  /** The focus from afar, beside a partner, has room for its name and no more. */
  protected readonly faces = computed(() => {
    const { mark, size, width } = this.placed()
    return this.isFocus() && size === 'small' && !hasFocusFace(width, this.text()) ? [] : [mark]
  })
  protected readonly small = computed(() => {
    const { width } = this.placed()
    const face = this.isFocus() && this.faces().length > 0 ? FOCUS_FACE : 0
    return smallName(this.mark(), width - face, this.text())
  })
  protected readonly short = computed(() => {
    const { shortNames, name } = this.mark()
    return fittingName(shortNames, this.placed().width, this.text()) || name
  })
  protected readonly name = computed(() =>
    this.mark().legendary ? 'type-card-name-legendary text-ink-2' : 'type-card-name'
  )
  protected readonly inside = computed(() =>
    this.isFocus()
      ? 'flex-row ' + (this.placed().size === 'full' ? 'gap-2 px-2 py-2' : 'gap-1 px-1 py-1')
      : this.placed().size === 'full'
        ? 'flex-col px-2 py-2'
        : 'flex-col px-0.5 py-1'
  )
  protected readonly frame = computed(() => {
    const { kind, legendary, actions } = this.mark()
    const isTwice = actions?.some(({ id }) => id === 'repeated')
    const line = this.isFocus()
      ? 'line-selected border border-accent bg-surface-1'
      : kind === 'more'
        ? 'border border-hairline-strong bg-surface-0 hover:border-accent'
        : kind === 'reference'
          ? 'border border-b-3 border-hairline-strong border-b-accent bg-surface-0'
          : isTwice
            ? 'border-3 border-double border-ink-3 bg-surface-0 hover:border-accent'
            : legendary
              ? 'border border-dashed border-ink-3 bg-surface-0 hover:border-accent'
              : 'border border-hairline-strong bg-surface-0 hover:border-accent'
    const sought = this.found() ? ' outline-3 outline-accent' : ''
    return 'flex w-full flex-1 items-center rounded-sm text-center text-ink-1 ' + line + sought
  })

  protected lose(): void {
    this.hasLost.set(true)
  }
}
