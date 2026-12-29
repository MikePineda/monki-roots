import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** A person in the first column of an `rt-table`, as a link: `<a rt-table-person>`. */
@Component({
  selector: 'a[rt-table-person]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'ring-inside flex min-h-(--target) flex-col justify-center text-ink-1 transition-colors hover:bg-surface-2',
  },
  template: `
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
  `,
})
export class RtTablePersonComponent {
  readonly name = input.required<string>()
  readonly detail = input<string>()
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
}
