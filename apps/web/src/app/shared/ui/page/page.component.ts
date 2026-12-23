import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * The page shell: one centred column with the heading, the actions
 * (`<rt-stack rtPageActions>`) that wrap below it on a phone, and the content.
 */
@Component({
  selector: 'rt-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'mx-auto block w-full max-w-3xl px-4' },
  template: `
    <header class="flex flex-wrap items-center justify-between gap-4 border-b border-line py-4">
      <h1 class="text-2xl font-semibold">{{ heading() }}</h1>
      <ng-content select="[rtPageActions]" />
    </header>
    <main class="py-6"><ng-content /></main>
  `,
})
export class RtPageComponent {
  readonly heading = input.required<string>()
}
