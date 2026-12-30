import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import type { InvitationView } from '@monkiroots/shared'
import { CLOCK } from '../../core/clock'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { focusOnceDrawn } from '../../core/navigation/focus_once_drawn'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { InvitationLinks } from '../../core/visitor/invitation_links'
import { YOU_PATH, treePath } from '../../domain/address/tree_path'
import { canBeWithdrawn, linkWords } from '../../domain/invitation/link_words'
import { InviteSheet } from '../../layouts/inviting/invite_sheet'
import { RtActionRowComponent } from '../../shared/ui/action-row/action-row.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtCardComponent } from '../../shared/ui/card/card.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtIconComponent } from '../../shared/ui/icon/icon.component'
import { RtListComponent } from '../../shared/ui/list/list.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPageHeadComponent } from '../../shared/ui/page-head/page-head.component'
import { RtSizedComponent } from '../../shared/ui/sized/sized.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTableComponent } from '../../shared/ui/table/table.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { WithdrawSheet, type NamedLink } from './withdraw_sheet'

/** A link the server has not for this device, for whoever keeps the tree and for the rest. */
type NotDone = 'gone' | 'goneForKeeper' | 'notWithdrawn'
type Read =
  | { kind: 'loading' }
  | { kind: 'listed'; invitations: InvitationView[]; areRemembered: boolean }
  | { kind: 'offline' }
  | { kind: 'failed' }

/**
 * "Invitaciones": the links the server lists for this device, each with when it was made,
 * how many came in by it and until when it works, and the way to withdraw it. It has no
 * link to show: only the answer that made one has its secret.
 */
@Component({
  selector: 'app-invitations',
  imports: [
    InviteSheet,
    RouterLink,
    RtActionRowComponent,
    RtButtonComponent,
    RtCardComponent,
    RtEmptyStateComponent,
    RtIconComponent,
    RtListComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPageHeadComponent,
    RtSizedComponent,
    RtStackComponent,
    RtTableComponent,
    RtTextDirective,
    TranslocoPipe,
    WithdrawSheet,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="md">
      <rt-page-head
        [heading]="'inviting.list.title' | transloco"
        [lead]="'inviting.list.lead' | transloco"
      >
        <a
          rtPageHeadBack
          rt-button
          variant="text"
          data-testid="invitations.back"
          [routerLink]="you()"
        >
          <rt-icon name="arrow-left" />
          {{ 'inviting.list.back' | transloco }}
        </a>
      </rt-page-head>
      <rt-stack direction="row-from-desktop">
        <button
          rt-button
          type="button"
          variant="primary"
          aria-haspopup="dialog"
          data-testid="invitations.invite"
          (click)="invited(true)"
        >
          <rt-icon name="user-plus" />
          {{ 'inviting.action' | transloco }}
        </button>
      </rt-stack>
      <p rtText="body" role="status" data-testid="invitations.said">
        @if (isDone()) {
          {{ 'inviting.withdraw.done' | transloco }}
        }
      </p>
      <div aria-live="polite">
        @if (notDone(); as notDone) {
          <rt-note
            icon="circle-alert"
            data-testid="invitations.notDone"
            [text]="'inviting.withdraw.' + notDone | transloco"
          />
        }
      </div>
      <!-- Takes the focus when the button that had it is gone with its row. -->
      <section #links tabindex="-1" [attr.aria-label]="'inviting.list.rows' | transloco">
        <rt-stack gap="md">
          @switch (read().kind) {
            @case ('loading') {
              <rt-loading-state
                data-testid="invitations.loading"
                [label]="'inviting.list.loading' | transloco"
              />
            }
            @case ('listed') {
              @if (rows().length === 0) {
                <rt-empty-state
                  data-testid="invitations.empty"
                  icon="users"
                  [heading]="'inviting.list.emptyTitle' | transloco"
                  [text]="'inviting.list.emptyText' | transloco"
                />
              } @else {
                <rt-card padding="rows" data-testid="invitations.rows">
                  <rt-sized>
                    <ng-template #phone>
                      <ul rt-list>
                        @for (row of rows(); track row.id) {
                          <li data-testid="invitations.link">
                            <rt-action-row icon="link" [heading]="row.name" [detail]="row.detail">
                              @if (row.canBeWithdrawn) {
                                <button
                                  rt-button
                                  type="button"
                                  variant="text"
                                  aria-haspopup="dialog"
                                  data-testid="invitations.withdraw"
                                  [attr.aria-label]="row.withdraw"
                                  (click)="withdraw(row)"
                                >
                                  {{ 'inviting.withdraw.action' | transloco }}
                                </button>
                              }
                            </rt-action-row>
                          </li>
                        }
                      </ul>
                    </ng-template>
                    <ng-template #desktop>
                      <table rt-table words [attr.aria-label]="'inviting.list.rows' | transloco">
                        <thead>
                          <tr>
                            <th scope="col">{{ 'inviting.list.link' | transloco }}</th>
                            <th scope="col">{{ 'inviting.list.entered' | transloco }}</th>
                            <th scope="col">{{ 'inviting.list.until' | transloco }}</th>
                            <th scope="col">{{ 'inviting.list.what' | transloco }}</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of rows(); track row.id) {
                            <tr data-testid="invitations.link">
                              <th scope="row" rtText="body-strong">{{ row.name }}</th>
                              <td>{{ row.entered }}</td>
                              <td>{{ row.until }}</td>
                              <td>
                                @if (row.canBeWithdrawn) {
                                  <button
                                    rt-button
                                    type="button"
                                    variant="text"
                                    aria-haspopup="dialog"
                                    data-testid="invitations.withdraw"
                                    [attr.aria-label]="row.withdraw"
                                    (click)="withdraw(row)"
                                  >
                                    {{ 'inviting.withdraw.action' | transloco }}
                                  </button>
                                }
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </ng-template>
                  </rt-sized>
                </rt-card>
              }
              @if (!areRemembered()) {
                <rt-note
                  data-testid="invitations.forThisVisit"
                  [text]="'inviting.list.forThisVisit' | transloco"
                />
              }
            }
            @default {
              <rt-empty-state
                data-testid="invitations.unread"
                icon="circle-alert"
                [heading]="'inviting.list.' + read().kind + 'Title' | transloco"
                [text]="'inviting.list.' + read().kind + 'Text' | transloco"
              >
                <button rt-button type="button" data-testid="invitations.again" (click)="again()">
                  {{ 'inviting.sheet.again' | transloco }}
                </button>
              </rt-empty-state>
            }
          }
        </rt-stack>
      </section>
    </rt-stack>
    <app-invite-sheet [open]="inviting()" (openChange)="invited($event)" />
    <app-withdraw-sheet
      [slug]="slug()"
      [link]="asking()"
      (kept)="kept($event.isUnsure)"
      (withdrawn)="withdrawn()"
      (refused)="refused($event)"
    />
  `,
})
export default class InvitationsPage {
  private readonly store = inject(TreeStore)
  private readonly gate = inject(TreeGate)
  private readonly invitations = inject(InvitationLinks)
  private readonly texts = inject(PhraseTexts)
  private readonly clock = inject(CLOCK)
  private readonly links = viewChild.required<ElementRef<HTMLElement>>('links')
  private readonly takeFocus = focusOnceDrawn(() => this.links().nativeElement)

  protected readonly slug = computed(() => this.store.slug() ?? '')
  protected readonly you = computed(() => `${treePath(this.slug())}/${YOU_PATH}`)

  protected readonly read = signal<Read>({ kind: 'loading' })
  protected readonly inviting = signal(false)
  /** The link that somebody was asked about. */
  protected readonly asking = signal<NamedLink | null>(null)
  /** A link was withdrawn, until something else is done. */
  protected readonly isDone = signal(false)
  /** Why one was not, until something else is done. */
  protected readonly notDone = signal<NotDone | null>(null)
  /** Grows with every reading: an older answer is dropped. */
  private asked = 0

  protected readonly areRemembered = computed(() => {
    const read = this.read()
    return read.kind !== 'listed' || read.areRemembered
  })

  protected readonly rows = computed(() => {
    const read = this.read()
    if (read.kind !== 'listed') return []
    const { invitations } = read
    const language = this.texts.language()
    return invitations.map((invitation) => {
      const words = linkWords(invitation, invitations, this.clock(), language)
      const [name, entered, until] = [words.name, words.entered, words.until].map((phrase) =>
        this.texts.say(phrase)
      )
      return {
        ...{ id: invitation.id, invitation, name, entered, until },
        detail: this.texts.key('inviting.link.detail', { entered, until }),
        canBeWithdrawn: canBeWithdrawn(invitation),
        withdraw: this.texts.key('inviting.withdraw.actionOf', { name }),
      }
    })
  })

  constructor() {
    effect(() => {
      this.slug()
      untracked(() => {
        this.read.set({ kind: 'loading' })
        void this.load()
      })
    })
  }

  /**
   * It asks at once, with what the list knew, and corrects the question when the server says
   * how many came in since. An answer that does not come changes nothing.
   */
  protected async withdraw({ invitation, name }: NamedLink): Promise<void> {
    this.saidNothing()
    this.asking.set({ invitation, name })
    const slug = this.slug()
    const asked = ++this.asked
    const listed = await this.invitations.list(slug)
    if (asked !== this.asked || listed.kind !== 'listed') return
    this.read.set(listed)
    const row = this.rows().find(({ id }) => id === invitation.id)
    if (row === undefined || this.asking()?.invitation.id !== row.id) return
    this.asking.set({ invitation: row.invitation, name: row.name })
  }

  protected async kept(isUnsure: boolean): Promise<void> {
    const link = this.asking()
    this.asking.set(null)
    if (!isUnsure || link === null) return
    await this.load()
    if (this.listed(link)?.state === 'withdrawn') this.isDone.set(true)
    this.takeFocus()
  }

  protected async withdrawn(): Promise<void> {
    this.asking.set(null)
    this.isDone.set(true)
    await this.load()
    this.takeFocus()
  }

  /** This device no longer has that link. Only the list, read again, knows what became of it. */
  protected async refused(link: NamedLink): Promise<void> {
    this.asking.set(null)
    await this.load()
    const listed = this.listed(link)
    if (listed?.state === 'withdrawn') this.isDone.set(true)
    else if (listed !== undefined) this.notDone.set('notWithdrawn')
    else this.notDone.set(this.gate.isKeeper() ? 'goneForKeeper' : 'gone')
    this.takeFocus()
  }

  protected async again(): Promise<void> {
    await this.load()
    this.takeFocus()
  }

  /** Closed: the link that it may have made is one more of the list. */
  protected invited(isOpen: boolean): void {
    this.inviting.set(isOpen)
    this.saidNothing()
    if (!isOpen) void this.load()
  }

  /** What the list says of that link, or `undefined`. */
  private listed({ invitation }: NamedLink): InvitationView | undefined {
    const read = this.read()
    return read.kind === 'listed'
      ? read.invitations.find(({ id }) => id === invitation.id)
      : undefined
  }

  /** What was read stays on screen until the answer comes. */
  private async load(): Promise<void> {
    const slug = this.slug()
    const asked = ++this.asked
    if (slug === '') return
    const listed = await this.invitations.list(slug)
    if (asked !== this.asked) return
    if (listed.kind === 'locked') void this.gate.open(slug)
    if (listed.kind === 'listed') this.read.set(listed)
    else this.read.set({ kind: listed.kind === 'offline' ? 'offline' : 'failed' })
  }

  private saidNothing(): void {
    this.isDone.set(false)
    this.notDone.set(null)
  }
}
