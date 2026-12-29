import { ChangeDetectionStrategy, Component, input } from '@angular/core'

let created = 0

/**
 * A card with its heading inside and an action beside it (`<button rtPanelAction>`), then
 * the content. Like every card it is filled, with 20px corners and no edge.
 */
@Component({
  selector: 'rt-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'block rounded-md bg-surface-1 px-4 pt-1 pb-4',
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
