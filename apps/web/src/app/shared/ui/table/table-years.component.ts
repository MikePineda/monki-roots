import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core'

/**
 * The years of somebody in an `rt-table`: `<td rt-table-years>`. The other cells break
 * anywhere to fit a phone; here "1885–c. 1968" has a second line after its dash and nowhere
 * else, so nobody reads half a year. After a dot between two things there can be one too.
 */
@Component({
  selector: 'td[rt-table-years]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'wrap-normal!' },
  template: `{{ whole() }}`,
})
export class RtTableYearsComponent {
  readonly years = input.required<string>()
  protected readonly whole = computed(() => this.years().replace(/([^·]) /g, '$1\u00a0'))
}
