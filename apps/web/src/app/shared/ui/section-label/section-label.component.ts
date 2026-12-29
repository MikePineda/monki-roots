import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * What a card is, above it: `<h2 rt-section-label>¿Qué quieres saber?</h2>`. It stands 4px
 * in from the edge of its card, in the secondary ink. `rt-card` writes one from its `label`.
 */
@Component({
  selector: '[rt-section-label]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'type-label block px-1 wrap-anywhere text-ink-2' },
  template: `<ng-content />`,
})
export class RtSectionLabelComponent {}
