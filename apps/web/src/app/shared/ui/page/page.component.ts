import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The page shell: one phone-wide column with the heading, the actions
 * (`<rt-stack rtPageActions>`) that wrap below it, the content, a last line
 * at the foot (`rtPageFoot`), and an `<rt-bottom-nav>` that stays at the
 * bottom of the screen. Without `heading` the content brings its own.
 */
@Component({
  selector: 'rt-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto flex min-h-dvh w-full max-w-(--container-max) flex-col px-4' },
  template: `
    @if (heading()) {
      <header
        class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-ink-1 py-4"
      >
        <h1 class="type-display wrap-anywhere">{{ heading() }}</h1>
        <ng-content select="[rtPageActions]" />
      </header>
    }
    <div [class]="'flex flex-1 flex-col ' + (dimmed() ? 'opacity-40' : '')">
      <main class="flex-1 pt-[max(--spacing(6),env(safe-area-inset-top))] pb-6">
        <ng-content />
      </main>
      <div class="pb-[max(--spacing(8),env(safe-area-inset-bottom))] empty:hidden">
        <ng-content select="[rtPageFoot]" />
      </div>
    </div>
    <div class="sticky bottom-0 -mx-4"><ng-content select="rt-bottom-nav" /></div>
  `,
})
export class RtPageComponent {
  readonly heading = input<string>()
  /** Behind an open `<rt-sheet>`: the content steps back, the navigation does not. */
  readonly dimmed = input(false)
}
