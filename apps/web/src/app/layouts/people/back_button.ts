import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { WayBack } from '../../core/navigation/way_back'
import { TreeStore } from '../../core/tree/tree.store'
import { treePath } from '../../domain/address/tree_path'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'

/** The way back at the top of a page that is not in the navigation. */
@Component({
  selector: 'app-back-button',
  imports: [RtButtonComponent, RtIconComponent, RtStackComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack direction="row">
      <button rt-button type="button" variant="text" data-testid="back" (click)="goBack()">
        <rt-icon name="arrow-left" />
        {{ 'person.goBack' | transloco }}
      </button>
    </rt-stack>
  `,
})
export class BackButton {
  private readonly wayBack = inject(WayBack)
  private readonly store = inject(TreeStore)

  protected goBack(): void {
    this.wayBack.go(treePath(this.store.slug() ?? ''))
  }
}
