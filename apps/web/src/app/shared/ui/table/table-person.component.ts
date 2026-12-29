import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import type { Face } from '../face/face'
import { RtFaceComponent } from '../face/face.component'

/**
 * A person in the first column of an `rt-table`, as a link: `<a rt-table-person>`. With a
 * `face` it stands before the name, as in every row of people.
 */
@Component({
  selector: 'a[rt-table-person]',
  imports: [RtFaceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'ring-inside flex min-h-(--target) items-center gap-3 text-ink-1 transition-colors hover:bg-surface-2',
  },
  template: `
    @if (face(); as face) {
      <!-- The name is next to it. -->
      <rt-face size="small" alt="" [face]="face" />
    }
    <span class="flex min-w-0 flex-col justify-center">
      <span
        [class]="
          'underline decoration-accent decoration-1 underline-offset-4 ' +
          (legendary() ? 'type-name-legendary text-ink-2' : 'type-name-row')
        "
        >{{ name() }}</span
      >
      @if (detail()) {
        <span class="type-label mt-1 text-ink-2">{{ detail() }}</span>
      }
    </span>
  `,
})
export class RtTablePersonComponent {
  readonly name = input.required<string>()
  readonly detail = input<string>()
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  readonly face = input<Face>()
}
