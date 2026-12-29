import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The head of a page: its title with "Más opciones" at the right, one sentence under it,
 * then its modes.
 *
 * ```html
 * <rt-page-head [heading]="…" [lead]="…">
 *   <rt-more-options rtPageHeadOptions …>…</rt-more-options>
 *   <rt-mode-tabs rtPageHeadModes … />
 * </rt-page-head>
 * ```
 *
 * A page reached from another has a row over its title instead: the way back at the left
 * (`rtPageHeadBack`, a text button with its chevron) and at most one text button at the
 * right (`rtPageHeadAction`).
 *
 * A title keeps its words whole: where its longest one does not fit beside the button, the
 * button goes under it. Where the text is so large that one word fills the row
 * (`@max-words:`), it is set in `title` type.
 *
 * The title is the one `<h1>` of the page. On a phone what "Más opciones" opens stands
 * under the whole row; on a desktop it hangs under its button.
 */
@Component({
  selector: 'rt-page-head',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2 max-desktop:@container' },
  template: `
    <div class="flex min-h-(--target) flex-wrap items-center justify-between gap-2 empty:hidden">
      <ng-content select="[rtPageHeadBack]" />
      <ng-content select="[rtPageHeadAction]" />
    </div>
    @if (heading(); as heading) {
      <div class="flex min-h-(--target) flex-wrap items-center justify-between gap-x-3 gap-y-1">
        @if (level() === 1) {
          <h1 [class]="title">{{ heading }}</h1>
        } @else {
          <div role="heading" [class]="title" [attr.aria-level]="level()">{{ heading }}</div>
        }
        <ng-content select="[rtPageHeadOptions]" />
      </div>
    }
    @if (lead(); as lead) {
      <p class="type-body wrap-anywhere text-ink-2" data-testid="pageHead.lead">{{ lead }}</p>
    }
    <ng-content select="[rtPageHeadModes]" />
  `,
})
export class RtPageHeadComponent {
  /** A page about a person has none here: their name is its title (`rt-person-header`). */
  readonly heading = input<string>()
  /** One sentence: what the page shows and what to do on it. */
  readonly lead = input<string>()
  /** Only where a head is shown inside a page that has its own title, as the kit does. */
  readonly level = input(1)

  protected readonly title =
    'type-display min-w-0 flex-1 basis-[min-content] wrap-break-word text-ink-1 ' +
    'max-desktop:@max-words:[--type-display:var(--type-title)]'
}
