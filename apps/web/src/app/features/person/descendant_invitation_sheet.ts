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
import type { PersonSheet } from '@monkiroots/shared'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import {
  ancestorRoleKey,
  invitedDescendantKey,
  throughKey,
} from '../../domain/invitation/descendant_words'
import { descendantInvitationAddress } from '../../domain/invitation/invitation_address'
import {
  DESCENDANT_STEPS,
  isDescendantSteps,
  type DescendantSteps,
  type LineStep,
} from '../../domain/tree/descendant_line'
import { partnersBeside } from '../../domain/tree/partners_beside'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtSheetComponent } from '../../shared/ui/sheet/sheet.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { InvitationHandOver } from './invitation_hand_over'
import { namelessKey } from '../../domain/tree/nameless_key'

const STEPS: readonly LineStep[] = ['mother', 'father']
const isStep = (value: string): value is LineStep => STEPS.some((step) => step === value)
/** No partner was chosen yet, which is not the same as "only this person". */
const UNSAID = undefined

/**
 * An invitation for somebody the tree does not have: a child, a grandchild or a
 * great-grandchild of the person of this page. Whoever sends it can say through whom its
 * reader descends, and whether from the partner too; then the link says all of it. What
 * is left unsaid here is asked of whoever opens the link, and never made up. It is handed
 * over as every invitation is.
 */
@Component({
  selector: 'app-descendant-invitation-sheet',
  imports: [
    InvitationHandOver,
    RtButtonComponent,
    RtSegmentedControlComponent,
    RtSheetComponent,
    RtStackComponent,
    RtTextDirective,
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
          @if (asksRole()) {
            <rt-stack gap="sm">
              <p rtText="label">{{ 'person.inviteDescendant.role' | transloco }}</p>
              <rt-segmented-control
                testId="inviteDescendant.role"
                [label]="'person.inviteDescendant.role' | transloco"
                [options]="roles()"
                [value]="role() ?? ''"
                (valueChange)="sayRole($event)"
              />
            </rt-stack>
          }
          @for (step of between(); track step.at) {
            <rt-stack gap="sm">
              <p rtText="label">{{ step.label }}</p>
              <rt-segmented-control
                [testId]="'inviteDescendant.through.' + step.at"
                [label]="step.label"
                [options]="step.options"
                [value]="step.value ?? ''"
                (valueChange)="sayThrough(step.at, $event)"
              />
            </rt-stack>
          }
          @if (partners().length > 0) {
            <rt-stack gap="sm">
              <!-- The one place of the sheet with a name: it chooses among persons of this page. -->
              <p rtText="label">{{ 'person.inviteDescendant.partner' | transloco }}</p>
              @for (partner of partners(); track partner.id; let at = $index) {
                <button
                  rt-button
                  type="button"
                  [attr.data-testid]="'inviteDescendant.partner.' + at"
                  [pressed]="partnerId() === partner.id"
                  (click)="partnerId.set(partner.id)"
                >
                  {{
                    'person.inviteDescendant.also'
                      | transloco
                        : { name: partner.name.trim() || (namelessKey(partner) | transloco) }
                  }}
                </button>
              }
              <button
                rt-button
                type="button"
                data-testid="inviteDescendant.partner.none"
                [pressed]="partnerId() === null"
                (click)="partnerId.set(null)"
              >
                {{ 'person.inviteDescendant.only' | transloco }}
              </button>
            </rt-stack>
          }
          @if (line() === null) {
            <p rtText="caption" rtTextTone="secondary" data-testid="inviteDescendant.asks">
              {{ 'person.inviteDescendant.asks' | transloco }}
            </p>
          }
          @if (address(); as address) {
            <app-invitation-hand-over [address]="address" />
          }
        </rt-stack>
      }
    </rt-sheet>
  `,
})
export class DescendantInvitationSheet {
  protected readonly namelessKey = namelessKey

  private readonly store = inject(TreeStore)
  private readonly texts = inject(PhraseTexts)
  private readonly document = inject(DOCUMENT)

  /** The ancestor that the link names: the person of the page. */
  readonly person = input.required<PersonSheet>()
  readonly open = model(false)

  /** A child, each time the sheet opens; nothing else is said until somebody says it. */
  private readonly steps = linkedSignal<unknown, DescendantSteps>({
    source: this.open,
    computation: () => 1,
  })
  /** What the person is to the child they descend through, where the tree does not know their gender. */
  protected readonly role = linkedSignal<unknown, LineStep | null>({
    source: this.open,
    computation: () => null,
  })
  /** The reader's parent, then the reader's grandparent: each a mother or a father of the one below. */
  private readonly through = linkedSignal<unknown, readonly (LineStep | null)[]>({
    source: this.open,
    computation: () => [null, null],
  })
  protected readonly partnerId = linkedSignal<unknown, string | null | undefined>({
    source: this.open,
    computation: () => UNSAID,
  })

  /** The control speaks in texts. */
  protected readonly chosen = computed(() => `${this.steps()}`)
  protected readonly options = computed(() =>
    DESCENDANT_STEPS.map((steps) => ({
      value: `${steps}`,
      label: this.texts.key(invitedDescendantKey(steps)),
    }))
  )
  protected readonly asksRole = computed(() => this.person().gender === 'unknown')
  protected readonly roles = computed(() =>
    STEPS.map((step) => ({
      value: step,
      label: this.texts.key(ancestorRoleKey(this.steps(), step)),
    }))
  )
  /** A question for each relative between the reader and this person. */
  protected readonly between = computed(() =>
    ([0, 1] as const).slice(0, this.steps() - 1).map((at) => ({
      at,
      label: this.texts.key(throughKey(at, 'label')),
      value: this.through()[at],
      options: STEPS.map((step) => ({ value: step, label: this.texts.key(throughKey(at, step)) })),
    }))
  )
  protected readonly partners = computed(() => partnersBeside(this.person()))

  /** The whole way up, once every step of it was said; `null` until then. */
  protected readonly line = computed<LineStep[] | null>(() => {
    const { gender } = this.person()
    const last = gender === 'female' ? 'mother' : gender === 'male' ? 'father' : this.role()
    const between = this.through().slice(0, this.steps() - 1)
    const isSaid = this.partners().length === 0 || this.partnerId() !== UNSAID
    if (last === null || !isSaid || between.some((step) => step === null)) return null
    return [...(between as LineStep[]), last]
  })
  /** From where this page was loaded: no address of the app is written anywhere else. */
  protected readonly address = computed(() =>
    descendantInvitationAddress(this.document.location.origin, this.store.slug() ?? '', {
      ...{ personId: this.person().id, steps: this.steps(), line: this.line() },
      partnerId: this.partnerId() ?? null,
    })
  )

  protected choose(value: string): void {
    const steps = Number(value)
    if (isDescendantSteps(steps)) this.steps.set(steps)
  }

  protected sayRole(value: string): void {
    if (isStep(value)) this.role.set(value)
  }

  protected sayThrough(at: 0 | 1, value: string): void {
    if (isStep(value))
      this.through.update((said) => said.map((step, i) => (i === at ? value : step)))
  }
}
