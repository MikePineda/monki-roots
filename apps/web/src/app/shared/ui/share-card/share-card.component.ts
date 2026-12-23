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
import { shareCardImage } from './share-card-image'
import type { ShareCardContent } from './share-card-layout'

/**
 * A card to share, as the image that will arrive: 1080 by 1350, always on
 * paper, also in the dark theme. `image` is that very file.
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
        width="1080"
        height="1350"
        [src]="address"
        [alt]="alt()"
      />
    } @else if (drawing.error()) {
      <rt-note icon="circle-alert" data-failed [text]="failedLabel()" />
    } @else {
      <div
        class="type-label mx-auto flex aspect-4/5 h-[42dvh] min-h-48 items-center justify-center border border-hairline bg-surface-2 p-4 text-center text-ink-2"
      >
        {{ loadingLabel() }}
      </div>
    }
  `,
})
export class RtShareCardComponent {
  readonly content = input.required<ShareCardContent>()
  /** The whole text of the card. */
  readonly alt = input.required<string>()
  readonly loadingLabel = input.required<string>()
  readonly failedLabel = input.required<string>()

  private readonly page = inject(DOCUMENT)
  protected readonly drawing = resource({
    params: () => this.content(),
    loader: ({ params }) => shareCardImage(this.page, params),
  })
  /** The file, once it is drawn. */
  readonly image = computed(() => (this.drawing.hasValue() ? this.drawing.value() : null))
  protected readonly address = signal<string | null>(null)

  constructor() {
    effect((onCleanup) => {
      const image = this.image()
      if (image === null) return this.address.set(null)
      const address = URL.createObjectURL(image)
      this.address.set(address)
      onCleanup(() => URL.revokeObjectURL(address))
    })
  }
}
