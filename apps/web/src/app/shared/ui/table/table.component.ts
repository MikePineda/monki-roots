import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * A plain data table, which stands in a card: the first column is a name, the others are
 * figures or short words. Its headings are captions, smaller than the cells, over a rule; the
 * rows are parted by hairlines. The columns stand 8px apart and the cells break anywhere, so
 * that five one-word headings fit a phone without a cut. A `roomy` one keeps its
 * words whole on a desktop.
 */
@Component({
  selector: 'table[rt-table]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "roomy() ? 'desktop:[&_:is(td,th)]:wrap-break-word' : ''",
    'class':
      'type-year w-full border-collapse text-ink-1 [&_:is(td,th)]:py-2 [&_:is(td,th)]:pr-2 ' +
      '[&_:is(td,th)]:text-left [&_:is(td,th)]:wrap-anywhere [&_:is(td,th):last-child]:pr-0 ' +
      '[&_:is(td,th):not(:first-child)]:text-right [&_tbody_tr]:border-b ' +
      '[&_tbody_tr]:border-hairline [&_tbody:last-child_tr:last-child]:border-b-0 ' +
      '[&_tbody_th]:font-normal [&_thead]:border-b [&_thead]:border-hairline-strong ' +
      '[&_thead]:[font:var(--type-caption)] [&_thead]:text-ink-2 [&_thead_th]:font-semibold',
  },
  template: `<ng-content />`,
})
export class RtTableComponent {
  /** It has a column of a desktop to itself, and few columns of its own. */
  readonly roomy = input(false, { transform: booleanAttribute })
}
