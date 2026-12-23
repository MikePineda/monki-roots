import { ChangeDetectionStrategy, Component, input } from '@angular/core'

let created = 0

/**
 * The one raised sheet of a screen: a small heading, an action beside it
 * (`<button rtPanelAction>`) and the content.
 */
@Component({
  selector: 'rt-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'block rounded-sm border border-hairline bg-surface-1 px-3.5 pt-1 pb-3',
    'role': 'group',
    '[attr.aria-labelledby]': 'headingId',
  },
  template: `
    <div class="flex min-h-(--target) flex-wrap items-center justify-between gap-x-3">
      <div
        class="type-label text-ink-2"
        role="heading"
        [attr.aria-level]="level()"
        [id]="headingId"
      >
        {{ heading() }}
      </div>
      <ng-content select="[rtPanelAction]" />
    </div>
    <ng-content />
  `,
})
export class RtPanelComponent {
  readonly heading = input.required<string>()
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(2)

  protected readonly headingId = `rt-panel-${++created}`
}
