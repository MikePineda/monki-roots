import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/** The heading of a group of rows of an `rt-table`, first in its own `<tbody>`. */
@Component({
  selector: 'tr[rt-table-group]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'border-ink-1!' },
  template: `
    <th scope="rowgroup" [attr.colspan]="columns()">
      <span class="flex flex-wrap items-baseline justify-between gap-x-3 pt-3">
        <span class="type-name">{{ heading() }}</span>
        @if (detail()) {
          <span class="type-label text-ink-2">{{ detail() }}</span>
        }
      </span>
    </th>
  `,
})
export class RtTableGroupComponent {
  readonly heading = input.required<string>()
  /** Such as how many of the group are known. */
  readonly detail = input<string>()
  readonly columns = input.required<number>()
}
