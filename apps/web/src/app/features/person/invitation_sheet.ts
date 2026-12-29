import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  model,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeStore } from '../../core/tree/tree.store'
import { invitationAddress } from '../../domain/invitation/invitation_address'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { InvitationHandOver } from './invitation_hand_over'

/**
 * An invitation for one person: a link that takes whoever opens it for them, and a few
 * words, handed to the device.
 */
@Component({
  selector: 'app-invitation-sheet',
  imports: [InvitationHandOver, RtSheetComponent, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="invite"
      [heading]="'person.invite.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      @if (open()) {
        <app-invitation-hand-over [address]="address()" />
      }
    </rt-sheet>
  `,
})
export class InvitationSheet {
  private readonly store = inject(TreeStore)
  private readonly document = inject(DOCUMENT)

  /** Whom the link takes its reader for. */
  readonly personId = input.required<string>()
  readonly open = model(false)

  /** From where this page was loaded: no address of the app is written anywhere else. */
  protected readonly address = computed(() =>
    invitationAddress(this.document.location.origin, this.store.slug() ?? '', this.personId())
  )
}
