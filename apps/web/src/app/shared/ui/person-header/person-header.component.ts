import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import { RtBranchMarkerComponent } from '../branch/branch-marker.component'
import { RtPortraitComponent, type PortraitSource } from '../portrait/portrait.component'

/**
 * Who a page is about: name, years and places, how far to trust it (the
 * content: an `rt-note` or an `rt-legend-marker`) and what they are to the
 * reader. With a portrait, pressing it asks for a larger one.
 */
@Component({
  selector: 'rt-person-header',
  imports: [RtBranchMarkerComponent, RtPortraitComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div class="flex items-start gap-4">
      <div class="min-w-0 flex-1 wrap-anywhere">
        <div #title [class]="nameClasses()" role="heading" [attr.aria-level]="level()">
          {{ name() }}
        </div>
        @for (line of lines(); track $index) {
          <p class="type-year mt-1 text-ink-2">{{ line }}</p>
        }
      </div>
      @if (portrait(); as portrait) {
        <button
          type="button"
          aria-haspopup="dialog"
          data-testid="person.portrait"
          [class]="portraitIsLost() ? 'hidden' : 'mt-1 shrink-0 cursor-pointer'"
          (click)="enlarge.emit()"
        >
          <rt-portrait
            size="large"
            [alt]="portraitAlt()"
            [source]="portrait"
            (lost)="portraitIsLost.set(true)"
          />
        </button>
      }
    </div>
    <ng-content />
    @if (relation()) {
      <p class="type-lead flex gap-3 text-ink-1">
        @if (branch(); as slot) {
          <rt-branch-marker class="pt-2" [slot]="slot" />
        }
        <span class="min-w-0 wrap-anywhere">{{ relation() }}</span>
      </p>
    }
  `,
})
export class RtPersonHeaderComponent {
  readonly name = input.required<string>()
  /** Years and places, one per line. */
  readonly lines = input<readonly string[]>([])
  readonly portrait = input<PortraitSource>()
  /** What the portrait is, which is also the name of its button. */
  readonly portraitAlt = input('')
  readonly enlarge = output<void>()
  /** What they are to the reader, as a sentence. */
  readonly relation = input<string>()
  /** The branch the sentence names. */
  readonly branch = input<BranchSlot | null>(null)
  /** Past the legendary line: the name in italics. */
  readonly legendary = input(false)
  /** Heading level, so it fits the outline of its page. */
  readonly level = input(1)

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  private readonly title = viewChild<ElementRef<HTMLElement>>('title')

  private readonly portraitAddress = computed(() => this.portrait()?.src)
  /** Then there is nothing to press either. */
  protected readonly portraitIsLost = linkedSignal({
    source: this.portraitAddress,
    computation: () => false,
  })
  protected readonly nameClasses = computed(
    () => `type-display text-balance ${this.legendary() ? 'text-ink-2 italic' : 'text-ink-1'}`
  )

  /** Where the name is on the screen, for an `rt-running-head`. */
  box(): DOMRect {
    return (this.title()?.nativeElement ?? this.host).getBoundingClientRect()
  }
}
