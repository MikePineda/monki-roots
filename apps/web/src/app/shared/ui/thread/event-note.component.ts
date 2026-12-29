import { ChangeDetectionStrategy, Component, input } from '@angular/core'

/**
 * What happened in the world between two persons of an `rt-thread`, as a row of its own: an
 * open diamond where a person has a circle, the year and a short name. It leads nowhere.
 */
@Component({
  selector: 'rt-event-note',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'type-label flex items-center gap-3 border-b border-hairline py-2.5 text-ink-2',
  },
  template: `
    <span class="inline-flex w-11 shrink-0 justify-center" aria-hidden="true">
      <svg
        class="size-4 fill-surface-1 stroke-ink-1"
        viewBox="0 0 16 16"
        stroke-width="1.6"
        focusable="false"
      >
        <path d="M8 1 15 8 8 15 1 8Z" />
      </svg>
    </span>
    <span class="min-w-0 flex-1 wrap-break-word"
      ><span class="font-bold tabular-nums">{{ year() }}</span> · {{ text() }}</span
    >
  `,
})
export class RtEventNoteComponent {
  readonly year = input.required<string>()
  readonly text = input.required<string>()
}
