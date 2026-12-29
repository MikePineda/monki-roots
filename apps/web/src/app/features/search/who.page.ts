import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { Router } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { BackButton } from '../../layouts/people/back_button'
import { WhoQuestion } from '../../layouts/search/who_question'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** "Who am I?": the person everything is seen from, for whoever wants another one. */
@Component({
  selector: 'app-who',
  imports: [BackButton, RtStackComponent, TranslocoPipe, WhoQuestion],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <app-back-button />
      <app-who-question [heading]="'who.title' | transloco" (choose)="choose($event)" />
    </rt-stack>
  `,
})
export default class WhoPage {
  private readonly store = inject(TreeStore)
  private readonly router = inject(Router)

  protected choose(personId: string): void {
    if (this.store.chooseViewer(personId)) {
      void this.router.navigateByUrl(treePath(this.store.slug() ?? ''))
    }
  }
}
