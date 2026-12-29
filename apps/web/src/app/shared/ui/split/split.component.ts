import { NgTemplateOutlet } from '@angular/common'
import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'
import { RtSplitLastDirective } from './split-last.directive'

/**
 * What the two parts are from a desktop on, by what DESIGN.md gives each page:
 * - `panel`: a stage that takes the room, and a side panel of 360 to 400px, 24px apart.
 *   Both reach the foot of the window.
 * - `column`: the column of a phone, and beside it the rest, 32px apart (Inicio).
 * - `person`: who somebody is, and beside it the rest, 40px apart (the page of a person).
 * - `halves`: a question and its answers, as wide as each other, 40px apart (the first visit).
 */
export type SplitKind = 'panel' | 'column' | 'person' | 'halves'

/** What a phone shows: both parts, the side after the main one, or the one the page is on. */
export type SplitOnPhone = 'both' | 'main' | 'side'

const KINDS: Record<SplitKind, string> = {
  panel:
    'desktop:flex-1 desktop:gap-6 ' +
    'desktop:grid-cols-[minmax(0,1fr)_clamp(var(--side-panel-min),var(--side-panel-share),var(--side-panel-max))]',
  column: 'desktop:gap-8 desktop:grid-cols-[var(--column-max)_minmax(0,1fr)]',
  person: 'desktop:gap-10 desktop:grid-cols-[var(--person-lead)_minmax(0,1fr)]',
  halves: 'desktop:gap-10 desktop:grid-cols-2',
}
/** A part is a column of its own: a row of tabs over a card. */
const PART = 'flex min-w-0 flex-col gap-3'
/** The last thing of a part reaches the foot of the window, as its panel does. */
const TO_THE_FOOT = 'desktop:*:last:flex-1'
const AWAY_ON_A_PHONE = 'max-desktop:hidden'

/**
 * A main part and a side part: the side is whatever has `rtSplitSide`, the main part
 * everything else. Two columns from a desktop on, the main part at the left; below it one
 * column, where the side follows the main part.
 *
 * A page whose side is one of its modes on a phone (the table of the map, the list of
 * everybody) says which of the two a phone shows with `phone`; the other is not displayed
 * there, so nobody reads or reaches it. A desktop always shows both.
 *
 * Something of the main part that a phone shows after the side goes in an
 * `<ng-template rtSplitLast>` (the fact of the day on Inicio).
 *
 * The main part always comes first in the page, so reading and the Tab key go the way of
 * the eye on every screen. The parts are plain boxes: what is in them names itself.
 */
@Component({
  selector: 'rt-split',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', '[attr.data-kind]': 'kind()' },
  template: `
    <div [class]="part('main')" data-part="main">
      <ng-content />
      @if (desktop() && last(); as last) {
        <ng-container [ngTemplateOutlet]="last.content" />
      }
    </div>
    <div [class]="part('side') + ' empty:hidden'" data-part="side">
      <ng-content select="[rtSplitSide]" />
    </div>
    @if (!desktop() && last(); as last) {
      <div [class]="part('main')" data-part="last">
        <ng-container [ngTemplateOutlet]="last.content" />
      </div>
    }
  `,
})
export class RtSplitComponent {
  readonly kind = input<SplitKind>('panel')
  readonly phone = input<SplitOnPhone>('both')

  protected readonly desktop = isDesktopWide()
  protected readonly last = contentChild(RtSplitLastDirective)

  protected readonly classes = computed(() => `grid gap-3 ${KINDS[this.kind()]}`)

  protected part(name: 'main' | 'side'): string {
    const away = this.phone() !== 'both' && this.phone() !== name
    return [
      PART,
      ...(this.kind() === 'panel' ? [TO_THE_FOOT] : []),
      ...(away ? [AWAY_ON_A_PHONE] : []),
    ].join(' ')
  }
}
