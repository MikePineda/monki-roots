import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** A part of a page: an ink rule, its title, and the content. */
@Component({
  selector: 'rt-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3 border-t border-ink-1 pt-3' },
  template: `
    <div class="type-title text-pretty wrap-break-word" role="heading" [attr.aria-level]="level()">
      {{ heading() }}
    </div>
    <ng-content />
  `,
})
export class RtSectionComponent {
  readonly heading = input.required<string>()
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(2)
}
