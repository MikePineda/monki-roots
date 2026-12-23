import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * Shows its content in one theme, whatever the page's theme is. It bleeds
 * into the gutters of the page, so its content is as wide as on a screen.
 */
@Component({
  selector: 'rt-theme-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': '-mx-4 block border-y border-hairline bg-surface-0 px-4 py-6 text-ink-1',
    '[attr.data-theme]': 'theme()',
  },
  template: `<ng-content />`,
})
export class RtThemeFrameComponent {
  readonly theme = input.required<'light' | 'dark'>()
}
