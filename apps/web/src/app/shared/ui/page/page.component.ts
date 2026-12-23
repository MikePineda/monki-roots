import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The page shell: one phone-wide column with the heading, the actions
 * (`<rt-stack rtPageActions>`) that wrap below it, the content, and an
 * `<rt-bottom-nav>` that stays at the bottom of the screen.
 */
@Component({
  selector: 'rt-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto flex min-h-dvh w-full max-w-(--container-max) flex-col px-4' },
  template: `
    <header
      class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-ink-1 py-4"
    >
      <h1 class="type-display wrap-anywhere">{{ heading() }}</h1>
      <ng-content select="[rtPageActions]" />
    </header>
    <main class="flex-1 py-6"><ng-content /></main>
    <div class="sticky bottom-0 -mx-4"><ng-content select="rt-bottom-nav" /></div>
  `,
})
export class RtPageComponent {
  readonly heading = input.required<string>()
}
