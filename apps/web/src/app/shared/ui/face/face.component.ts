import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core'
import type { BranchSlot } from '../branch/branch'
import type { Face } from './face'

/**
 * In a row or a chip; in the head of a sheet or a family figure; in the peek sheet and at the
 * head of a person's page, larger on a desktop; at that head on a desktop. `fill` is as wide
 * as what holds it, for a drawing that sizes its own faces.
 */
export type FaceSize = 'small' | 'medium' | 'large' | 'xl' | 'fill'

const SIZES: Record<FaceSize, string> = {
  small: 'size-11',
  medium: 'size-14',
  large: 'size-19 lg:size-24',
  xl: 'size-42',
  fill: 'w-full',
}

const TINTS: Record<BranchSlot, string> = {
  1: 'bg-branch-1-soft',
  2: 'bg-branch-2-soft',
  3: 'bg-branch-3-soft',
  4: 'bg-branch-4-soft',
}

/**
 * The portrait of a person, or what stands for it, always in a circle that has its size
 * before anything is in it: the image, flat while it loads; one or two initials on the tint
 * of the person's branch, or on the warm wash without a single branch; an empty dashed ring
 * for somebody who is not in the tree. No silhouette and no question mark.
 *
 * An image that cannot be loaded gives way to the initials, and is not asked for again until
 * its address is another one. `alt` is empty where the name is next to it, as in a row.
 */
@Component({
  selector: 'rt-face',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()' },
  template: `
    @if (face().missing) {
      <span
        class="block size-full rounded-full border-2 border-dashed border-hairline-strong"
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="alt() ? null : true"
      ></span>
    } @else if (shown()) {
      <!-- A new element for each address: the old one would show the face before it next to
           another name until the new image is there. -->
      @for (src of [address()]; track src) {
        <img
          class="block size-full rounded-full bg-surface-2 object-cover"
          loading="lazy"
          decoding="async"
          [attr.width]="face().portrait?.width"
          [attr.height]="face().portrait?.height"
          [alt]="alt()"
          [src]="src"
          (error)="giveUp()"
        />
      }
    } @else {
      <span
        [class]="
          'type-face flex size-full items-center justify-center overflow-hidden rounded-full ' +
          'whitespace-nowrap text-ink-1 ' +
          tint()
        "
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() || null"
        [attr.aria-hidden]="alt() ? null : true"
        >{{ face().initials }}</span
      >
    }
  `,
})
export class RtFaceComponent {
  readonly face = input.required<Face>()
  readonly size = input<FaceSize>('small')
  /** Whose face it is, where no name stands beside it. */
  readonly alt = input('')
  /** The image could not be loaded. */
  readonly lost = output<void>()

  /** A signal of its own: the same address in a new object is not another chance. */
  protected readonly address = computed(() => this.face().portrait?.src ?? null)
  /** False once the image has failed, until there is another address. */
  private readonly loads = linkedSignal({
    source: this.address,
    computation: (src) => src !== null,
  })
  protected readonly shown = this.loads.asReadonly()

  protected readonly tint = computed(() => {
    const branch = this.face().branch
    return branch === undefined ? 'bg-warm-soft' : TINTS[branch]
  })
  protected readonly classes = computed(
    () =>
      `@container block aspect-square shrink-0 rounded-full ${SIZES[this.size()]}` +
      // Two pixels of whatever paper is behind stay between the face and its ring.
      (this.face().you ? ' outline-2 outline-offset-2 outline-ink-1' : '')
  )

  protected giveUp(): void {
    this.loads.set(false)
    this.lost.emit()
  }
}
