import { Directive, computed, input } from '@angular/core'

export type TextVariant = 'body' | 'muted' | 'heading' | 'critical'

const VARIANTS: Record<TextVariant, string> = {
  body: 'text-base text-ink-1',
  muted: 'text-base text-ink-2',
  heading: 'text-lg font-semibold text-ink-1',
  critical: 'text-base text-status-critical',
}

/** Text style of any text element: `<p rtText="muted">`. Long words wrap. */
@Directive({
  selector: '[rtText]',
  host: { '[class]': 'classes()' },
})
export class RtTextDirective {
  readonly rtText = input.required<TextVariant>()

  protected readonly classes = computed(() => `wrap-anywhere ${VARIANTS[this.rtText()]}`)
}
