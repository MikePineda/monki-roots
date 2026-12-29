import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core'

export type ColumnCount = 2 | 3
/** `groups`: each column is a group under its label. `cards`: each is one card. */
export type ColumnGap = 'groups' | 'cards'

const COUNTS: Record<ColumnCount, string> = {
  2: 'desktop:grid-cols-2',
  3: 'desktop:grid-cols-3',
}
/** Below a desktop they are one under the other, as near as two groups or two cards are. */
const GAPS: Record<ColumnGap, string> = {
  groups: 'gap-3 desktop:gap-8',
  cards: 'gap-2 desktop:gap-3',
}

/**
 * Two or three equal columns from a desktop on, one below it. Each child is a column, in
 * the order it is given: left to right on a desktop is top to bottom on a phone, so reading
 * and the Tab key go the way of the eye. On a list it keeps the list:
 * `<ul rt-columns><li>…</li></ul>`.
 */
@Component({
  selector: 'rt-columns, ul[rt-columns], ol[rt-columns]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()',
    '[attr.data-count]': 'count()',
    // The explicit role keeps it a list in Safari, which drops it without bullets.
    '[attr.role]': 'isList ? "list" : null',
  },
  template: `<ng-content />`,
})
export class RtColumnsComponent {
  readonly count = input<ColumnCount>(2)
  readonly gap = input<ColumnGap>('groups')

  protected readonly isList = /^[ou]l$/i.test(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.localName
  )
  protected readonly classes = computed(
    () => `grid grid-cols-1 *:min-w-0 ${COUNTS[this.count()]} ${GAPS[this.gap()]}`
  )
}
