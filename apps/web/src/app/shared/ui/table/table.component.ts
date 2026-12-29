import { ChangeDetectionStrategy, Component } from '@angular/core'

/**
 * A plain data table: the first column is text, the others are figures. Its headings are
 * captions, smaller than the cells, and the columns stand 8px apart, so that five one-word
 * headings fit a phone without a cut.
 */
@Component({
  selector: 'table[rt-table]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'type-year w-full border-collapse text-ink-1 [&_:is(td,th)]:py-2 [&_:is(td,th)]:pr-2 ' +
      '[&_:is(td,th)]:text-left [&_:is(td,th)]:wrap-anywhere [&_:is(td,th):last-child]:pr-0 ' +
      '[&_:is(td,th):not(:first-child)]:text-right [&_tbody_tr]:border-b ' +
      '[&_tbody_tr]:border-hairline [&_tbody_th]:font-normal [&_thead]:border-b ' +
      '[&_thead]:border-ink-1 [&_thead]:[font:var(--type-caption)] [&_thead]:text-ink-2 ' +
      '[&_thead_th]:font-semibold',
  },
  template: `<ng-content />`,
})
export class RtTableComponent {}
