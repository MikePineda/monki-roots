import { ChangeDetectionStrategy, Component, input, output } from '@angular/core'
import { RouterLink } from '@angular/router'
import { RtIconComponent } from '../icon/icon.component'

const ACTION =
  'type-body-strong inline-flex min-h-(--target) min-w-(--target) cursor-pointer items-center text-accent ' +
  'transition-colors hover:text-accent-hover active:text-accent-pressed'

/**
 * Through whose eyes the tree is seen, and one way to change it: a place to
 * go with a `link`, something to do (`act`) without one.
 */
@Component({
  selector: 'rt-viewer-row',
  imports: [RouterLink, RtIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'mb-2 flex min-h-(--row) flex-wrap items-center gap-x-3 border-y border-hairline py-1 text-ink-1',
  },
  template: `
    <span class="flex min-w-0 flex-1 basis-40 items-center gap-3">
      <rt-icon name="user-round-check" />
      <span class="min-w-0 wrap-anywhere">
        <span class="type-label block text-ink-2">{{ label() }}</span>
        <span class="type-name block">{{ name() }}</span>
      </span>
    </span>
    @if (link(); as link) {
      <a [class]="classes" [routerLink]="link" (click)="act.emit()">{{ action() }}</a>
    } @else {
      <button type="button" [class]="classes" (click)="act.emit()">{{ action() }}</button>
    }
  `,
})
export class RtViewerRowComponent {
  readonly label = input.required<string>()
  readonly name = input.required<string>()
  /** What the link or the button says. */
  readonly action = input.required<string>()
  readonly link = input<string>()
  readonly act = output<void>()

  protected readonly classes = ACTION
}
