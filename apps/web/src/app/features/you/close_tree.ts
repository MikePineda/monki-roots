import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { TreeGate } from '../../core/tree/tree_gate'
import { treePath } from '../../domain/address/tree_path'
import { entryLinkPath } from '../../domain/invitation/entry_link'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Closing = 'idle' | 'closing' | 'offline' | 'failed'

/**
 * "Cerrar este árbol": it is erased from this device and the door is back. A tree that
 * could not be closed stays open, and says why.
 */
@Component({
  selector: 'app-close-tree',
  imports: [RtButtonComponent, RtNoteComponent, RtStackComponent, RtTextDirective, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <button
        rt-button
        type="button"
        data-testid="you.close"
        [loading]="closing() === 'closing'"
        [loadingLabel]="'more.closing' | transloco"
        (click)="close()"
      >
        {{ 'more.close' | transloco }}
      </button>
      <p rtText="label" data-testid="you.closeDetail">
        {{ (gate.isKeeper() ? 'more.closeDetail' : 'more.closeDetailGuest') | transloco }}
      </p>
      <div aria-live="polite">
        @if (closing() === 'offline') {
          <rt-note icon="circle-alert" [text]="'more.closeOffline' | transloco" />
        } @else if (closing() === 'failed') {
          <rt-note icon="circle-alert" [text]="'more.closeFailed' | transloco" />
        }
      </div>
    </rt-stack>
  `,
})
export class CloseTree {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)
  protected readonly closing = signal<Closing>('idle')

  protected async close(): Promise<void> {
    this.closing.set('closing')
    const slug = this.store.slug()
    const isGuest = this.gate.isGuest()
    const { kind } = await this.gate.close()
    this.closing.set(kind === 'locked' ? 'idle' : kind)
    if (kind !== 'locked' || slug === null) return
    // The door, at the address of the tree: whoever opens it next starts at its first page.
    // Whoever came by a link is told how to come back by one.
    void this.router.navigateByUrl(isGuest ? entryLinkPath(slug) : treePath(slug))
  }
}
