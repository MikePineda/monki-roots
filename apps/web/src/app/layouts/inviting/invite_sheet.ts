import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  model,
  signal,
  untracked,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { InvitationView } from '@monkiroots/shared'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { LivingLink } from '../../core/visitor/living_link'
import { INVITATIONS_PATH, treePath } from '../../domain/address/tree_path'
import { dayText } from '../../domain/invitation/day_text'
import { enteredPhrase, lastsPhrase } from '../../domain/invitation/link_words'
import { refusedLinkWords } from '../../domain/invitation/refused_link_words'
import { numberText } from '../../domain/number_text'
import { shareMessage } from '../../domain/sharing/share_message'
import type { Refusal } from '../../domain/visitor/refusal'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtDialogComponent } from '../../shared/ui/dialog/dialog.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'

type Step =
  | { kind: 'making' }
  | { kind: 'ready'; invitation: InvitationView; address: string }
  | { kind: 'refused'; refusal: Refusal }
type Handed = 'copied' | 'copyFailed' | 'shareFailed'

/**
 * "Invitar a la familia", for anybody who is inside. Opening it is the whole request: it
 * asks nothing, has the one link of this device ready (`LivingLink`) and hands it to the
 * device. Whoever opens it owns `open`.
 *
 * The link is a secret. It is in the text that the person sends or copies, and on the screen
 * only when the device could not copy it; closing the sheet drops it from here.
 */
@Component({
  selector: 'app-invite-sheet',
  imports: [
    RouterLink,
    RtButtonComponent,
    RtDialogComponent,
    RtIconComponent,
    RtNoteComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-dialog
      data-testid="invite"
      [heading]="'inviting.action' | transloco"
      [closeLabel]="'more.dismiss' | transloco"
      [closeKeyLabel]="'more.dismissKey' | transloco"
      [(open)]="open"
    >
      <rt-stack gap="md">
        <!-- One region for the whole wait: what it says next is announced. -->
        <div role="status" data-testid="invite.status">
          @if (refused(); as refused) {
            <rt-note icon="circle-alert" [text]="refused.text" />
          } @else {
            <p rtText="body" rtTextTone="secondary">
              {{ (ready() ? 'inviting.sheet.ready' : 'inviting.sheet.making') | transloco }}
            </p>
          }
        </div>
        @if (ready(); as ready) {
          <rt-stack gap="sm">
            <rt-note icon="clock" tone="plain" data-testid="invite.lasts" [text]="ready.lasts" />
            <rt-note icon="users" tone="plain" data-testid="invite.uses" [text]="ready.uses" />
            <rt-note
              icon="user-round-check"
              tone="plain"
              [text]="
                (gate.isKeeper() ? 'inviting.sheet.saysToYou' : 'inviting.sheet.says') | transloco
              "
            />
          </rt-stack>
          <rt-stack gap="sm">
            @if (ready.canShare) {
              <button
                rt-button
                type="button"
                variant="primary"
                data-testid="invite.share"
                (click)="share(ready.message)"
              >
                <rt-icon name="share-2" />
                {{ 'inviting.sheet.share' | transloco }}
              </button>
            }
            <button
              rt-button
              type="button"
              data-testid="invite.copy"
              [variant]="ready.canShare ? 'quiet' : 'primary'"
              (click)="copy(ready.message)"
            >
              <rt-icon name="link" />
              {{ 'inviting.sheet.copy' | transloco }}
            </button>
            <p rtText="body" role="status" data-testid="invite.handed">
              @if (handed(); as handed) {
                {{ 'inviting.sheet.' + handed | transloco }}
              }
            </p>
            @if (handed() === 'copyFailed') {
              <p rtText="body" data-testid="invite.address">{{ ready.address }}</p>
            }
          </rt-stack>
          <rt-note data-testid="invite.note" [text]="'inviting.sheet.note' | transloco" />
        }
        @if (refused()?.next === 'again') {
          <button
            rt-button
            type="button"
            variant="primary"
            data-testid="invite.again"
            (click)="ask()"
          >
            {{ 'inviting.sheet.again' | transloco }}
          </button>
        }
        @if (step().kind !== 'making') {
          <a
            rt-button
            [variant]="refused()?.next === 'list' ? 'primary' : 'text'"
            data-testid="invite.list"
            [routerLink]="list()"
            (click)="open.set(false)"
          >
            {{ 'inviting.sheet.list' | transloco }}
            <rt-icon name="chevron-right" />
          </a>
        }
      </rt-stack>
    </rt-dialog>
  `,
})
export class InviteSheet {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly living = inject(LivingLink)
  private readonly device = inject(DeviceSharing)
  private readonly texts = inject(PhraseTexts)
  private readonly clock = inject(CLOCK)

  readonly open = model(false)

  protected readonly step = signal<Step>({ kind: 'making' })
  /** What the last button has to say. A share that was dismissed says nothing. */
  protected readonly handed = signal<Handed | null>(null)
  /** Grows with every ask and every closing: an older answer is dropped. */
  private asked = 0

  protected readonly list = computed(
    () => `${treePath(this.store.slug() ?? '')}/${INVITATIONS_PATH}`
  )

  protected readonly ready = computed(() => {
    const step = this.step()
    if (step.kind !== 'ready') return null
    const { invitation, address } = step
    const language = this.texts.language()
    const now = this.clock()
    const uses =
      invitation.usedCount === 0
        ? this.texts.key('inviting.sheet.uses', { max: numberText(invitation.maxUses, language) })
        : this.texts.key('inviting.sheet.used', { entered: enteredPhrase(invitation, language) })
    const date = dayText(new Date(invitation.expiresAt), now, language)
    // The link on its last line, never in a field of its own, as in every text of the app.
    const message = shareMessage(this.texts.key('inviting.message', { date }), address)
    return {
      ...{ address, message, uses, canShare: this.device.canShare([], message) },
      lasts: this.texts.say(lastsPhrase(invitation, now, language)),
    }
  })

  protected readonly refused = computed(() => {
    const step = this.step()
    if (step.kind !== 'refused') return null
    const { isKeeper } = this.gate
    const { phrase, next } = refusedLinkWords(step.refusal, isKeeper(), this.texts.language())
    return { text: this.texts.say(phrase), next }
  })

  constructor() {
    effect(() => {
      const isOpen = this.open()
      untracked(() => (isOpen ? void this.ask() : this.forget()))
    })
  }

  protected async ask(): Promise<void> {
    this.forget()
    const { asked } = this
    const slug = this.store.slug()
    if (slug === null) return
    const link = await this.living.ask(slug)
    if (asked !== this.asked) return
    if (link.kind === 'made') {
      this.step.set({ kind: 'ready', invitation: link.invitation, address: link.address })
      return
    }
    this.step.set({ kind: 'refused', refusal: link })
    // The tree is not open here any more: its layout asks the server and shows the door.
    if (link.kind === 'locked') void this.gate.open(slug)
  }

  protected async share(message: string): Promise<void> {
    this.handed.set(null)
    const { asked } = this
    const outcome = await this.device.share([], message)
    if (outcome === 'failed' && asked === this.asked) this.handed.set('shareFailed')
  }

  protected async copy(message: string): Promise<void> {
    this.handed.set(null)
    const { asked } = this
    const isCopied = await this.device.copy(message)
    if (asked === this.asked) this.handed.set(isCopied ? 'copied' : 'copyFailed')
  }

  private forget(): void {
    this.asked++
    this.step.set({ kind: 'making' })
    this.handed.set(null)
  }
}
