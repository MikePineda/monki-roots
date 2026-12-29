import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  computed,
  inject,
  input,
  linkedSignal,
  model,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { invitedDescendantKey } from '../../domain/invitation/descendant_words'
import { descendantInvitationAddress } from '../../domain/invitation/invitation_address'
import {
  DESCENDANT_STEPS,
  isDescendantSteps,
  type DescendantSteps,
} from '../../domain/tree/descendant_viewer'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { InvitationHandOver } from './invitation_hand_over'

/**
 * An invitation for somebody the tree does not have: a child, a grandchild or a
 * great-grandchild of the person of this page. The link names that person and how far
 * below its reader is, and whoever opens it is asked before anything changes. It is
 * handed over as every invitation is.
 */
@Component({
  selector: 'app-descendant-invitation-sheet',
  imports: [
    InvitationHandOver,
    RtSegmentedControlComponent,
    RtSheetComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-sheet
      data-testid="inviteDescendant"
      [heading]="'person.inviteDescendant.title' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [(open)]="open"
    >
      @if (open()) {
        <rt-stack gap="md">
          <rt-segmented-control
            testId="inviteDescendant.who"
            [label]="'person.inviteDescendant.who' | transloco"
            [options]="options()"
            [value]="chosen()"
            (valueChange)="choose($event)"
          />
          @if (address(); as address) {
            <app-invitation-hand-over [address]="address" />
          }
        </rt-stack>
      }
    </rt-sheet>
  `,
})
export class DescendantInvitationSheet {
  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly document = inject(DOCUMENT)

  /** The ancestor that the link names: the person of the page. */
  readonly personId = input.required<string>()
  readonly open = model(false)

  /** A child, each time the sheet opens. */
  private readonly steps = linkedSignal<unknown, DescendantSteps>({
    source: this.open,
    computation: () => 1,
  })
  /** The control speaks in texts. */
  protected readonly chosen = computed(() => `${this.steps()}`)
  protected readonly options = computed(() =>
    DESCENDANT_STEPS.map((steps) => ({
      value: `${steps}`,
      label: this.texts.key(invitedDescendantKey(steps)),
    }))
  )
  /** From where this page was loaded: no address of the app is written anywhere else. */
  protected readonly address = computed(() =>
    descendantInvitationAddress(this.document.location.origin, this.store.slug() ?? '', {
      ...{ personId: this.personId(), steps: this.steps() },
    })
  )

  protected choose(value: string): void {
    const steps = Number(value)
    if (isDescendantSteps(steps)) this.steps.set(steps)
  }
}
