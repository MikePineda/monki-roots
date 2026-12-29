import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  type TemplateRef,
} from '@angular/core'
import { isDesktopWide } from '../breakpoint/desktop-width'

/**
 * The same thing in two shapes, one for a phone and one for a desktop, where no rule of CSS
 * takes one to the other: a figure of faces and a list. Only the one of this size is in the
 * page, so nobody hears it twice. For everything else a component adapts by itself.
 *
 * ```html
 * <rt-sized>
 *   <ng-template #phone>…</ng-template>
 *   <ng-template #desktop>…</ng-template>
 * </rt-sized>
 * ```
 */
@Component({
  selector: 'rt-sized',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `<ng-container [ngTemplateOutlet]="shown()" />`,
})
export class RtSizedComponent {
  private readonly isDesktop = isDesktopWide()
  private readonly phone = contentChild.required<TemplateRef<unknown>>('phone')
  private readonly desktop = contentChild.required<TemplateRef<unknown>>('desktop')
  protected readonly shown = computed(() => (this.isDesktop() ? this.desktop() : this.phone()))
}
