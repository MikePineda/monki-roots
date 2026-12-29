import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  input,
} from '@angular/core'
import { RtSectionLabelComponent } from '../section-label/section-label.component'

/**
 * `rows` is for a list: its rows bring their own height, and hairlines part them. `flush` is
 * for one whose rows bring their padding too.
 */
export type CardPadding = 'normal' | 'snug' | 'rows' | 'flush'

const PADDINGS: Record<CardPadding, string> = {
  normal: 'p-4',
  snug: 'p-3.5',
  rows: 'px-4 py-1',
  // Rows that are washed from edge to edge when they are chosen.
  flush: 'overflow-hidden',
}

let created = 0

/**
 * The one container: a filled card on the paper of the page, without an edge or a shadow.
 * With a `label` it says above itself what it is, and is a group of that name. A list of
 * rows is one card (`padding="rows"` around an `rt-list`). A card never holds a card: in the
 * side panel of a desktop, which is one, a card with `inPanel` has no paper of its own.
 */
@Component({
  selector: 'rt-card',
  imports: [RtSectionLabelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'class': 'flex min-w-0 flex-col gap-1.5',
    '[attr.role]': "label() ? 'group' : null",
    '[attr.aria-labelledby]': 'label() ? labelId : null',
  },
  template: `
    @if (label()) {
      <div rt-section-label role="heading" [attr.aria-level]="level()" [id]="labelId">
        {{ label() }}
      </div>
    }
    <div [class]="classes()"><ng-content /></div>
  `,
})
export class RtCardComponent {
  /** What the card is, as a statement or a question. */
  readonly label = input<string>()
  /** Heading level of the label, so it fits the outline of its page. */
  readonly level = input(2)
  readonly padding = input<CardPadding>('normal')
  readonly inPanel = input(false, { transform: booleanAttribute })

  protected readonly labelId = `rt-card-${++created}`
  protected readonly classes = computed(
    () =>
      `min-w-0 rounded-md bg-surface-1 text-ink-1 ${PADDINGS[this.padding()]}` +
      (this.inPanel() ? ' desktop:rounded-none desktop:bg-transparent desktop:p-0' : '')
  )
}
