import { Directive, computed, input } from '@angular/core'

/** The type scale of docs/design/DESIGN.md, in its order. */
export const TEXT_STYLES = [
  'number-hero',
  'display',
  'number',
  'title',
  'name',
  'name-row',
  'name-legendary',
  'lead',
  'body',
  'body-strong',
  'year',
  'label',
  'relation',
  'caption',
  'sky',
  'fan',
  'face',
  'fan-centre',
  'card-name',
  'card-name-legendary',
] as const

export type TextStyle = (typeof TEXT_STYLES)[number]
export type TextTone = 'primary' | 'secondary' | 'tertiary'

const CLASSES: Record<TextStyle, string> = {
  'number-hero': 'type-number-hero',
  'display': 'type-display text-balance',
  'number': 'type-number',
  'title': 'type-title text-balance',
  'name': 'type-name',
  'name-row': 'type-name-row',
  'name-legendary': 'type-name-legendary',
  'lead': 'type-lead',
  'body': 'type-body',
  'body-strong': 'type-body-strong',
  'year': 'type-year',
  'label': 'type-label',
  // For `rt-relation-pill`.
  'relation': 'type-relation',
  'caption': 'type-caption',
  // For `rt-star-chart`, whose text is on a canvas.
  'sky': 'type-sky',
  // For `rt-fan`, whose text is SVG.
  'fan': 'type-fan',
  // Initials in a face: as large as its container says.
  'face': 'type-face',
  'fan-centre': 'type-fan-centre',
  // For the cards of `rt-family-tree`.
  'card-name': 'type-card-name',
  'card-name-legendary': 'type-card-name-legendary',
}
const TONES: Record<TextTone, string> = {
  primary: 'text-ink-1',
  secondary: 'text-ink-2',
  tertiary: 'text-ink-3',
}
/** The styles whose ink is not the primary one. */
const DEFAULT_TONES: Partial<Record<TextStyle, TextTone>> = {
  'name-legendary': 'secondary',
  'year': 'secondary',
  'label': 'secondary',
  'caption': 'tertiary',
}

/** Text style of any text element: `<h2 rtText="title">`. Long words wrap. */
@Directive({
  selector: '[rtText]',
  host: { '[class]': 'classes()' },
})
export class RtTextDirective {
  readonly rtText = input.required<TextStyle>()
  /** Another ink than the usual one of the style. */
  readonly rtTextTone = input<TextTone>()

  protected readonly classes = computed(() => {
    const style = this.rtText()
    const tone = this.rtTextTone() ?? DEFAULT_TONES[style] ?? 'primary'
    return `wrap-anywhere ${CLASSES[style]} ${TONES[tone]}`
  })
}
