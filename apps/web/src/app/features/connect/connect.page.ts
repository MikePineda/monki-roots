import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import {
  AssistantRequestsClient,
  type DecisionResult,
} from '../../core/assistants/assistant_requests.client'
import { LanguageService } from '../../core/i18n/language.service'
import { LEAVE_APP } from '../../core/navigation/leave_app'
import { whoAsks } from '../../domain/assistants/who_asks'
import type { Phrase } from '../../domain/phrase'
import { waitingPhrase } from '../../domain/waiting_phrase'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSectionComponent } from '../../shared/ui/section/section.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { TreeProof } from './tree_proof'

type Problem = Exclude<DecisionResult, { kind: 'decided' } | { kind: 'gone' }>

/** What the assistant will read, a line each. */
const READS = [
  { icon: 'users', key: 'connect.reads.people' },
  { icon: 'eye-off', key: 'connect.reads.living' },
  { icon: 'lock', key: 'connect.reads.only' },
] as const

/**
 * `/connect?request=<id>`, where the server sends the browser when an assistant asks to
 * read a tree. It says who asks, which tree and what leaves the server. Anybody can send
 * this link to somebody else, so it always says to go on only if one started it.
 */
@Component({
  selector: 'app-connect',
  imports: [
    RtButtonComponent,
    RtEmptyStateComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSectionComponent,
    RtStackComponent,
    RtTextDirective,
    TranslocoPipe,
    TreeProof,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isGone()) {
      <rt-empty-state
        data-testid="connect.gone"
        icon="clock"
        [heading]="'connect.goneTitle' | transloco"
        [text]="'connect.gone' | transloco"
      />
    } @else if (asked.isLoading()) {
      <rt-loading-state [label]="'connect.loading' | transloco" />
    } @else if (asking(); as asking) {
      <!-- "post", so that not even a form sent without script puts the passphrase in the address. -->
      <form method="post" novalidate data-testid="connect.form" (submit)="allow($event)">
        <rt-stack gap="lg">
          <rt-stack gap="sm">
            <h2 rtText="title">{{ 'connect.title' | transloco }}</h2>
            <p rtText="lead" data-testid="connect.who">
              {{ who().key | transloco: who().params }}
            </p>
            <p rtText="body-strong">{{ 'connect.started' | transloco }}</p>
            @if (who().isUnknown) {
              <rt-note
                icon="circle-alert"
                data-testid="connect.warning"
                [text]="'connect.warning' | transloco"
              />
            } @else {
              <p rtText="label" data-testid="connect.host">
                {{ 'connect.host' | transloco: { host: asking.host } }}
              </p>
            }
          </rt-stack>
          <app-tree-proof [trees]="asking.trees" />
          <rt-section [heading]="'connect.canRead' | transloco">
            <rt-stack gap="sm" data-testid="connect.reads">
              @for (line of reads; track line.key) {
                <rt-note [icon]="line.icon" [text]="line.key | transloco" />
              }
            </rt-stack>
            <p rtText="body" data-testid="connect.provider">
              {{ 'connect.provider' | transloco }}
            </p>
          </rt-section>
          <rt-stack gap="sm">
            <div aria-live="polite" data-testid="connect.problem">
              @if (problem(); as problem) {
                <p rtText="body-strong">{{ problem.lead | transloco }}</p>
                <p rtText="body">{{ problem.text.key | transloco: problem.text.params }}</p>
              }
            </div>
            <button
              rt-button
              type="submit"
              variant="primary"
              data-testid="connect.allow"
              [disabled]="busy() === 'deny'"
              [loading]="busy() === 'allow'"
              [loadingLabel]="(leaving() ? 'connect.leaving' : 'connect.allowing') | transloco"
            >
              {{ 'connect.allow' | transloco }}
            </button>
            <button
              rt-button
              type="button"
              data-testid="connect.deny"
              [disabled]="busy() === 'allow'"
              [loading]="busy() === 'deny'"
              [loadingLabel]="(leaving() ? 'connect.leaving' : 'connect.denying') | transloco"
              (click)="deny()"
            >
              {{ 'connect.deny' | transloco }}
            </button>
          </rt-stack>
        </rt-stack>
      </form>
    } @else {
      <rt-empty-state
        data-testid="connect.failed"
        icon="circle-alert"
        [heading]="'connect.loadFailedTitle' | transloco"
        [text]="'connect.loadFailed' | transloco"
      >
        <button rt-button type="button" data-testid="connect.retry" (click)="asked.reload()">
          {{ 'connect.retry' | transloco }}
        </button>
      </rt-empty-state>
    }
  `,
})
export default class ConnectPage {
  private readonly client = inject(AssistantRequestsClient)
  private readonly language = inject(LanguageService).language
  private readonly leave = inject(LEAVE_APP)
  private readonly proof = viewChild(TreeProof)

  /** The id in the query of the address. */
  readonly request = input<string>()

  protected readonly reads = READS
  protected readonly asked = resource({
    params: () => this.request() ?? '',
    loader: ({ params }) =>
      params === '' ? Promise.resolve({ kind: 'gone' as const }) : this.client.read(params),
  })
  protected readonly asking = computed(() => {
    const asked = this.asked.value()
    return asked?.kind === 'found' ? asked.request : null
  })
  private readonly answeredElsewhere = signal(false)
  protected readonly isGone = computed(
    () => this.answeredElsewhere() || this.asked.value()?.kind === 'gone'
  )
  protected readonly who = computed(() => whoAsks(this.asking()!))

  protected readonly busy = signal<'allow' | 'deny' | null>(null)
  /** Answered: the browser is on its way back to the assistant. */
  protected readonly leaving = signal(false)
  private readonly refusal = signal<Problem | null>(null)
  protected readonly problem = computed<{ lead: string; text: Phrase } | null>(() => {
    const refusal = this.refusal()
    switch (refusal?.kind) {
      case undefined:
        return null
      case 'too_many_attempts':
        return {
          lead: 'unlock.limitedLead',
          text: waitingPhrase('unlock.limited', refusal!.retryAfterSeconds, this.language()),
        }
      case 'refused':
        return { lead: 'connect.refusedLead', text: { key: 'connect.refused', params: {} } }
      case 'offline':
      case 'failed':
        return {
          lead: `unlock.${refusal!.kind}Lead`,
          text: { key: `connect.${refusal!.kind}`, params: {} },
        }
    }
  })

  protected allow(event: Event): void {
    event.preventDefault()
    if (this.busy() !== null) return
    const proof = this.proof()?.read()
    if (proof) void this.answer('allow', (id) => this.client.approve(id, proof))
  }

  protected deny(): void {
    if (this.busy() === null) void this.answer('deny', (id) => this.client.deny(id))
  }

  private async answer(
    decision: 'allow' | 'deny',
    send: (requestId: string) => Promise<DecisionResult>
  ): Promise<void> {
    this.busy.set(decision)
    this.refusal.set(null)
    const result = await send(this.request()!)
    if (result.kind === 'decided') {
      this.leaving.set(true)
      this.leave(result.redirectUrl)
      return
    }
    this.busy.set(null)
    if (result.kind === 'gone') this.answeredElsewhere.set(true)
    else this.refusal.set(result)
  }
}
