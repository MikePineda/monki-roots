import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** Shows its content in one theme, whatever the page's theme is. */
@Component({
  selector: 'rt-theme-frame',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'block rounded-md border border-line bg-surface-0 p-4 text-ink-1',
    '[attr.data-theme]': 'theme()',
  },
  template: `<ng-content />`,
})
export class RtThemeFrameComponent {
  readonly theme = input.required<'light' | 'dark'>()
}
