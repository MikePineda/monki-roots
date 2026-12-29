import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The heading of a group of rows of an `rt-table`, first in its own `<tbody>`: a small label
 * over the same rule as the headings of the columns.
 */
@Component({
  selector: 'tr[rt-table-group]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'border-hairline-strong!' },
  template: `
    <th scope="rowgroup" [attr.colspan]="columns()">
      <span class="flex flex-wrap items-baseline justify-between gap-x-3 pt-3">
        <span class="type-label text-ink-2">{{ heading() }}</span>
        @if (detail()) {
          <span class="type-caption text-ink-2">{{ detail() }}</span>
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
