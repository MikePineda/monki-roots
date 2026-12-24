import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core'

/** Where an image is, and its own size in pixels. */
export interface PortraitSource {
  src: string
  width: number
  height: number
}

/** In a row of a list, in a panel, on the page of a person, enlarged in a sheet; `fill` is as wide as what holds it. */
export type PortraitSize = 'small' | 'medium' | 'large' | 'full' | 'fill'

const WIDTHS: Record<PortraitSize, string> = {
  small: 'w-(--portrait-small)',
  medium: 'w-(--portrait-medium)',
  large: 'w-(--portrait-large)',
  full: 'mx-auto w-(--portrait-full) max-w-full',
  fill: 'w-full',
}

/**
 * The face of a person in a hairline frame: a box of 4:5 that has its size before the
 * image is there. An image that cannot be loaded takes its frame with it, and is not
 * asked for again until its address is another one.
 *
 * Without a portrait use nothing, except where every person has a frame, as in the family
 * tree: there `initials` stand in it, also when the image fails.
 *
 * `alt` is empty where the name is next to it, as in a list.
 */
@Component({
  selector: 'rt-portrait',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (shown()) {
      <!-- A new element for each address: the old one would show the face before it next to
           another name until the new image is there. -->
      @for (src of [address()]; track src) {
        <img
          class="block aspect-4/5 w-full rounded-sm border border-hairline bg-surface-2 object-cover"
          loading="lazy"
          decoding="async"
          [attr.width]="source()?.width"
          [attr.height]="source()?.height"
          [alt]="alt()"
          [src]="src"
          (error)="giveUp()"
        />
      }
    } @else if (initials()) {
      <span
        class="portrait-initials flex aspect-4/5 w-full items-center justify-center overflow-hidden rounded-sm border border-hairline bg-surface-2 text-ink-2"
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="alt() ? null : true"
        >{{ initials() }}</span
      >
    }
  `,
})
export class RtPortraitComponent {
  readonly source = input.required<PortraitSource | null>()
  readonly alt = input.required<string>()
  readonly size = input.required<PortraitSize>()
  /** One or two letters for the frame of whoever has no portrait. */
  readonly initials = input('')
  /** The image could not be loaded. */
  readonly lost = output<void>()

  /** A signal of its own: the same address in a new object is not another chance. */
  protected readonly address = computed(() => this.source()?.src ?? null)
  /** False once the image has failed, until there is another address. */
  private readonly loads = linkedSignal({
    source: this.address,
    computation: (src) => src !== null,
  })
  protected readonly shown = this.loads.asReadonly()

  protected readonly classes = computed(() =>
    this.shown() || this.initials() ? `@container block shrink-0 ${WIDTHS[this.size()]}` : 'hidden'
  )

  protected giveUp(): void {
    this.loads.set(false)
    this.lost.emit()
  }
}
