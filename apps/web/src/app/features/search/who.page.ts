import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { entryStepPath } from '../../domain/entry/entry_step'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { BackButton } from '../../layouts/people/back_button'
import { WhoOrOutside } from '../../layouts/search/who_or_outside'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/**
 * "Who am I?": the person everything is seen from, for whoever wants another one. Somebody
 * who came by a link says it in the questions of their first visit, whose answer is sent.
 */
@Component({
  selector: 'app-who',
  imports: [BackButton, RtStackComponent, TranslocoPipe, WhoOrOutside],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <app-back-button />
      <app-who-or-outside
        [heading]="'who.title' | transloco"
        (choose)="choose($event)"
        (descend)="descend($event)"
      />
    </rt-stack>
  `,
})
export default class WhoPage {
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)

  constructor() {
    const gate = inject(TreeGate)
    effect(() => {
      const slug = this.store.slug()
      if (!gate.isGuest() || slug === null) return
      const address = entryStepPath(slug, 'side')
      untracked(() => void this.router.navigateByUrl(address, { replaceUrl: true }))
    })
  }

  protected choose(personId: string): void {
    if (this.store.chooseViewer(personId)) this.toTheCover()
  }

  protected descend(viewer: DescendantViewer): void {
    if (this.store.chooseDescendantOf(viewer)) this.toTheCover()
  }

  private toTheCover(): void {
    void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
  }
}
