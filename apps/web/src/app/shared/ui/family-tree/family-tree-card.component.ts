import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core'
import { RtIconComponent } from '../icon/icon.component'
import { RtPortraitComponent } from '../portrait/portrait.component'
import { fittingName, type PlacedMark } from './family-tree-layout'

/**
 * One place of an `rt-family-tree`: a card of paper with the engraving of the person, their
 * name and years; farther away the portrait with a short name, and then only the portrait.
 * A gap is dashed and nobody can press it.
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
    @if (placed().size === 'mini') {
      <span
        [class]="frame() + ' min-h-0 overflow-hidden'"
        [attr.role]="isOpen() ? 'button' : 'img'"
        [attr.aria-label]="isOpen() ? null : mark().label"
        [attr.tabindex]="isOpen() ? (reachable() ? 0 : -1) : null"
        [attr.data-mark]="mark().id"
        [attr.aria-current]="isFocus() || null"
      >
        <span class="sr-only">{{ mark().label }}</span>
        @if (mark().portrait; as portrait) {
          <rt-portrait size="fill" alt="" [source]="portrait" (lost)="lost.emit(portrait.src)" />
        } @else if (mark().kind === 'more' && placed().width >= 14) {
          <span aria-hidden="true" class="type-caption text-accent">+</span>
        }
      </span>
    } @else if (isOpen()) {
      <button
        type="button"
        [class]="frame() + ' cursor-pointer transition-colors ' + padding()"
        [attr.tabindex]="reachable() ? 0 : -1"
        [attr.data-mark]="mark().id"
        [attr.aria-current]="isFocus() || null"
      >
        <span class="sr-only">{{ mark().label }}</span>
        @if (mark().portrait; as portrait) {
          <rt-portrait
            alt=""
            [size]="placed().size === 'full' ? 'medium' : 'small'"
            [source]="portrait"
            (lost)="lost.emit(portrait.src)"
          />
        }
        @if (mark().kind === 'more') {
          <span
            aria-hidden="true"
            class="type-caption flex items-center justify-center gap-1 text-accent"
          >
            <rt-icon name="arrow-up" />
            <span class="wrap-anywhere">{{
              placed().size === 'full' ? mark().name : short()
            }}</span>
          </span>
        } @else if (placed().size === 'full') {
          <span aria-hidden="true" [class]="name() + ' w-full wrap-anywhere'">{{
            mark().name
          }}</span>
          @for (line of mark().lines; track $index) {
            <span aria-hidden="true" class="type-caption tabular-nums text-ink-2">{{ line }}</span>
          }
          @if (isFocus()) {
            <span aria-hidden="true" class="type-caption text-accent">{{ openLabel() }}</span>
          }
        } @else {
          <span
            aria-hidden="true"
            [class]="
              'type-caption max-w-full wrap-anywhere ' +
              (mark().legendary ? 'text-ink-2 italic' : '')
            "
            >{{ short() }}</span
          >
        }
      </button>
      @if (placed().size === 'full') {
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
      }
    } @else {
      <span
        role="img"
        [attr.aria-label]="mark().label"
        [class]="frame() + ' type-caption text-ink-2 ' + padding()"
        [attr.data-mark]="mark().id"
      >
        {{ placed().size === 'full' ? mark().name : short() }}
      </span>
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
  /** The address of an image that could not be loaded. */
  readonly lost = output<string>()

  protected readonly mark = computed(() => this.placed().mark)
  protected readonly left = computed(() => this.placed().x - this.placed().width / 2)
  protected readonly isOpen = computed(() => ['person', 'more'].includes(this.mark().kind))
  protected readonly short = computed(() => {
    const { shortNames, name } = this.mark()
    return fittingName(shortNames, this.placed().width, this.text()) || name
  })
  protected readonly name = computed(() =>
    this.mark().legendary ? 'type-card-name-legendary text-ink-2' : 'type-card-name'
  )
  protected readonly padding = computed(() =>
    this.placed().size === 'full' ? 'gap-0 px-2 py-2' : 'gap-0 px-0.5 py-1'
  )
  protected readonly frame = computed(() => {
    const { kind, legendary, actions } = this.mark()
    const isTwice = actions?.some(({ id }) => id === 'repeated')
    const line = this.isFocus()
      ? 'line-selected border border-accent bg-surface-1'
      : kind === 'more'
        ? 'border border-hairline-strong bg-surface-0 hover:border-accent'
        : kind !== 'person'
          ? 'border border-dashed border-hairline-strong bg-surface-0'
          : isTwice
            ? 'border-3 border-double border-ink-3 bg-surface-0 hover:border-accent'
            : legendary
              ? 'border border-dashed border-ink-3 bg-surface-0 hover:border-accent'
              : 'border border-hairline-strong bg-surface-0 hover:border-accent'
    // A small mark without a portrait is a stroke of ink, and a gap an empty one.
    const ink =
      this.placed().size === 'mini' && kind === 'person' && !legendary && !this.mark().portrait
        ? ' bg-surface-2'
        : ''
    const sought = this.found() ? ' outline-3 outline-accent' : ''
    return (
      'flex w-full flex-1 flex-col items-center justify-center rounded-sm text-center text-ink-1 ' +
      line +
      ink +
      sought
    )
  })
}
