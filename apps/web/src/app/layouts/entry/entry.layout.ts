import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { Title } from '@angular/platform-browser'
import { ActivatedRoute } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { UnfinishedWork } from '../../core/app_update/unfinished_work'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { ScrollReturn } from '../../core/navigation/scroll_return'
import { WayBack } from '../../core/navigation/way_back'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import { KeptLink } from '../../core/visitor/kept_link'
import { LinkEntry, type LinkEntryResult } from '../../core/visitor/link_entry'
import { entryStep } from '../../domain/entry/entry_step'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFirstVisitFrameComponent } from '../../shared/ui/first-visit-frame/first-visit-frame.component'
import { RtFirstVisitLanguageDirective } from '../../shared/ui/first-visit-frame/first-visit-language.directive'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { TreeTrouble } from '../tree/tree_trouble'
import { ConfirmQuestion } from './confirm.question'
import { EntryVisit } from './entry_visit'
import { KinshipQuestion } from './kinship.question'
import { LanguageSwitch } from './language_switch'
import { LinkTrouble } from './link_trouble'
import { NameQuestion } from './name.question'
import { PartnerQuestion } from './partner.question'
import { PeopleQuestion } from './people.question'
import { ResultScreen } from './result.screen'
import { SideQuestion } from './side.question'
import { ThroughQuestion } from './through.question'
import { WelcomeScreen } from './welcome.screen'
import { WordsQuestion } from './words.question'

/** What the address of a link shows. */
type EntryScreen =
  | 'welcome'
  /** The link was tried and opens nothing any more. */
  | 'closed'
  /** Nobody is inside and the page has no link: a reload forgot it, or the tree was closed. */
  | 'again'
  | 'questions'
  /** Nothing is asked of them, and the tree did not open. */
  | 'notOpened'
  /** On its way: loading, or into the tree. */
  | 'loading'
  | 'trouble'

/**
 * Coming in by a link of the family, `/t/:slug/invitacion#<secret>`: the welcome, whose
 * button is the only thing that uses the link, then who they are, one question at a time,
 * and how the tree sees them. There is no way past the questions.
 *
 * Whoever is inside already and has said who they are goes on to the tree, whatever link
 * they opened, and so does whoever keeps it; a guest who has not is asked. The link itself
 * is never read here: `LinkEntry` has it, and every address after the welcome is written
 * anew, without it.
 */
@Component({
  selector: 'app-entry',
  imports: [
    ConfirmQuestion,
    KinshipQuestion,
    LanguageSwitch,
    LinkTrouble,
    NameQuestion,
    PartnerQuestion,
    PeopleQuestion,
    ResultScreen,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFirstVisitFrameComponent,
    RtFirstVisitLanguageDirective,
    RtLoadingStateComponent,
    RtStackComponent,
    RtTextDirective,
    SideQuestion,
    ThroughQuestion,
    TranslocoPipe,
    TreeTrouble,
    WelcomeScreen,
    WordsQuestion,
  ],
  providers: [PhraseTexts, EntryVisit],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-first-visit-frame>
      <rt-stack rtFirstVisitName gap="none">
        @if (gate.treeName(); as name) {
          <p rtText="caption">{{ 'entry.private' | transloco }}</p>
          <p rtText="name">{{ name }}</p>
        }
      </rt-stack>
      <ng-template rtFirstVisitLanguage><app-language-switch /></ng-template>
      @switch (screen()) {
        @case ('welcome') {
          <app-welcome-screen [entering]="entering()" [result]="result()" (enter)="enter()" />
        }
        @case ('closed') {
          <app-link-trouble kind="closed" />
        }
        @case ('again') {
          <app-link-trouble kind="again" />
        }
        @case ('questions') {
          @switch (shown()) {
            @case ('side') {
              <app-side-question />
            }
            @case ('name') {
              <app-name-question />
            }
            @case ('confirm') {
              <app-confirm-question />
            }
            @case ('people') {
              <app-people-question />
            }
            @case ('kinship') {
              <app-kinship-question />
            }
            @case ('through') {
              <app-through-question />
            }
            @case ('partner') {
              <app-partner-question />
            }
            @case ('words') {
              <app-words-question />
            }
            @case ('result') {
              <app-result-screen />
            }
          }
        }
        @case ('notOpened') {
          <rt-empty-state
            data-testid="entry.notOpened"
            icon="circle-alert"
            [level]="1"
            [heading]="'entry.notOpened.title' | transloco"
            [text]="'entry.notOpened.text' | transloco"
          >
            <button rt-button type="button" data-testid="entry.notOpened.again" (click)="goOn()">
              {{ 'entry.notOpened.again' | transloco }}
            </button>
          </rt-empty-state>
        }
        @case ('loading') {
          <rt-loading-state data-testid="entry.loading" [label]="'entry.loading' | transloco" />
        }
        @case ('trouble') {
          <app-tree-trouble (retry)="retry()" />
        }
      }
    </rt-first-visit-frame>
  `,
})
export default class EntryLayout {
  protected readonly gate = inject(TreeGate)
  private readonly store = inject(TreeStore)
  private readonly links = inject(LinkEntry)
  private readonly kept = inject(KeptLink)
  private readonly work = inject(UnfinishedWork)
  private readonly visit = inject(EntryVisit)

  /** From the address. */
  readonly slug = input.required<string>()
  /** From the query: the question on screen. */
  readonly step = input<unknown>()
  /** Whether the address changed to one with a link: never read, only that it did. */
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment)

  protected readonly entering = signal(false)
  /** How the last try to come in ended. Another link in the address begins again. */
  protected readonly result = linkedSignal<string | null | undefined, LinkEntryResult | null>({
    source: this.fragment,
    computation: (fragment, previous) => (fragment ? null : (previous?.value ?? null)),
  })

  protected readonly shown = computed(() => entryStep(this.step(), this.visit.progress()))

  /** The tree is open here and nothing newer is on its way. */
  private readonly isInside = computed(
    () =>
      this.gate.screen() === 'tree' &&
      this.gate.knowsKeeper() &&
      (!this.store.fromCache() || this.store.staleReason() !== null)
  )
  /** Nothing is asked: they said who they are before, or are not here by a link. */
  private readonly goesOn = computed(() => {
    if (!this.isInside() || this.visit.isAsking()) return false
    if (!this.gate.isGuest()) return true
    const step = this.step()
    return this.store.hasChosenViewer() && (step === undefined || step === 'result')
  })

  protected readonly screen = computed<EntryScreen>(() => {
    if (this.entering()) return 'welcome'
    if (this.visit.leaving()) return 'loading'
    switch (this.gate.screen()) {
      case 'tree':
        if (this.visit.isAsking()) return 'questions'
        return this.visit.notOpened() ? 'notOpened' : 'loading'
      case 'loading':
        return this.visit.isAsking() ? 'questions' : 'loading'
      case 'unlock':
        this.fragment()
        if (this.result()?.kind === 'closedLink') return 'closed'
        return this.links.hasLink(this.slug()) ? 'welcome' : 'again'
      default:
        return 'trouble'
    }
  })

  /** Set while a load of the page would lose what was begun. */
  private done: (() => void) | null = null

  constructor() {
    inject(ScrollReturn)
    inject(PortraitStore)
    // Counts the pages behind from the first one.
    inject(WayBack)
    const title = inject(Title)
    const outside = title.getTitle()
    // The tab says which tree it is: no question, nobody's name and nothing of the link.
    effect(() => title.setTitle(this.gate.treeName().trim() || outside))
    inject(DestroyRef).onDestroy(() => {
      title.setTitle(outside)
      this.done?.()
    })
    // Back from the door of whoever keeps the tree, or here by a link: it is asked for again.
    this.gate.showDoor(false)
    effect(() => {
      const slug = this.slug()
      untracked(() => void this.gate.open(slug))
    })
    effect(() => {
      if (this.entering() || !this.isInside()) return
      const goesOn = this.goesOn()
      untracked(() => (goesOn ? void this.goOn() : this.ask()))
    })
    // The address says the question that is on screen, and has no link from the first one on.
    effect(() => {
      if (this.screen() !== 'questions') return
      const [asked, shown] = [this.step(), this.shown()]
      if (asked !== shown || this.fragment()) untracked(() => void this.visit.stay(shown))
    })
    // The tree was closed, here or by whoever withdrew the link: what was answered is over.
    effect(() => {
      if (this.gate.screen() === 'unlock') untracked(() => this.visit.forget())
    })
  }

  protected async enter(): Promise<void> {
    if (this.entering()) return
    this.hold()
    this.entering.set(true)
    this.result.set(null)
    const result = await this.links.enter(this.slug())
    this.result.set(result)
    this.entering.set(false)
  }

  protected retry(): void {
    void this.gate.open(this.slug())
  }

  private ask(): void {
    this.hold()
    this.visit.begin()
  }

  /** The link of the address is of no use to them: nothing is sent, and the page forgets it. */
  protected async goOn(): Promise<void> {
    await this.visit.enterTree(this.slug())
    this.kept.forget(this.slug())
  }

  /** From the first press on, loading the page again would cost them what they did. */
  private hold(): void {
    this.done ??= this.work.begin()
  }
}
