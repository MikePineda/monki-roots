import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
} from '@angular/core'
import { RtNoteComponent } from '../note/note.component'
import { FontsAreLate, shareCardImage } from './share-card-image'
import {
  CARD_FORMATS,
  CARD_WIDTH,
  type CardFormat,
  type ShareCardContent,
} from './share-card-layout'

/**
 * A card to share, as the image that will arrive: 1080 by 1350 or, for a
 * story, by 1920. Always on paper, also in the dark theme. `image` is that very file.
 * A card that gave up waiting for its fonts is drawn when they arrive after all.
 */
@Component({
  selector: 'rt-share-card',
  imports: [RtNoteComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @if (address(); as address) {
      <img
        class="mx-auto block h-[42dvh] min-h-48 w-auto max-w-full border border-hairline object-contain"
        [attr.width]="width"
        [attr.height]="height()"
        [src]="address"
        [alt]="alt()"
      />
    } @else if (hasFailed()) {
      <rt-note icon="circle-alert" data-failed [text]="failedLabel()" />
    } @else {
      <div
        [style.aspect-ratio]="width + ' / ' + height()"
        class="type-label mx-auto flex h-[42dvh] min-h-48 items-center justify-center border border-hairline bg-surface-2 p-4 text-center text-ink-2"
      >
        {{ loadingLabel() }}
      </div>
    }
  `,
})
export class RtShareCardComponent {
  readonly content = input.required<ShareCardContent>()
  readonly format = input<CardFormat>('post')
  /** The whole text of the card. */
  readonly alt = input.required<string>()
  readonly loadingLabel = input.required<string>()
  readonly failedLabel = input.required<string>()

  private readonly page = inject(DOCUMENT)
  protected readonly width = CARD_WIDTH
  protected readonly height = computed(() => CARD_FORMATS[this.format()].height)
  protected readonly drawing = resource({
    params: () => ({ content: this.content(), format: this.format() }),
    loader: ({ params }) => shareCardImage(this.page, params.content, params.format),
  })
  /** The file, once it is drawn. */
  readonly image = computed(() => (this.drawing.hasValue() ? this.drawing.value() : null))
  /** There is no image, and there will be none unless its fonts arrive late. */
  readonly hasFailed = computed(() => this.drawing.error() !== undefined)
  protected readonly address = signal<string | null>(null)

  constructor() {
    effect((onCleanup) => {
      const error = this.drawing.error()
      if (!(error instanceof FontsAreLate)) return
      let isStillWanted = true
      onCleanup(() => (isStillWanted = false))
      error.arrived.then(
        () => isStillWanted && this.drawing.reload(),
        // They never will: what the card says stays true.
        () => undefined
      )
    })
    effect((onCleanup) => {
      const image = this.image()
      if (image === null) return this.address.set(null)
      const address = URL.createObjectURL(image)
      this.address.set(address)
      onCleanup(() => URL.revokeObjectURL(address))
    })
  }
}
