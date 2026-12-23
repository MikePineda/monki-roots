import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { IconName } from './icon-names'

/**
 * One icon of the generated sprite (scripts/build-icon-sprite.mjs), 24px, in
 * the colour of the text around it. Decorative unless a `label` is given.
 */
@Component({
  selector: 'rt-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <svg
      class="size-6"
      [attr.role]="label() ? 'img' : null"
      [attr.aria-label]="label() ?? null"
      [attr.aria-hidden]="label() ? null : 'true'"
      focusable="false"
    >
      <use [attr.href]="'sprite/icons.svg#' + name()" />
    </svg>
  `,
})
export class RtIconComponent {
  readonly name = input.required<IconName>()
  readonly label = input<string>()
}
