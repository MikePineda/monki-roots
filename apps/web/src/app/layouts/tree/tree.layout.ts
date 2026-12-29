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
import { Title } from '@angular/platform-browser'
import { Router, RouterLink, RouterOutlet } from '@angular/router'
import { TranslocoPipe, translateSignal } from '@jsverse/transloco'
import { AppUpdater } from '../../core/app_update/app_updater'
import { ScrollReturn } from '../../core/navigation/scroll_return'
import { WayBack } from '../../core/navigation/way_back'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
import {
  carriesInvitation,
  readInvitation,
  withoutInvitation,
  type InvitationQuery,
} from '../../domain/invitation/invitation_address'
import { THREAD_PATH } from '../../domain/thread/thread_path'
import { fanPath, SEARCH_PATH, treePath } from '../../domain/address/tree_path'
import { RtBottomNavComponent } from '../../shared/ui/bottom-nav/bottom-nav.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPageComponent } from '../../shared/ui/page/page.component'
import { NewBuildNotice } from '../new_build/new_build_notice'
import { ShareSheet } from '../sharing/share_sheet'
import { MoreSheet } from './more.sheet'
import { OldAppNotice } from './old_app_notice'
import { UnlockScreen } from './unlock.screen'
import { ViewerNotice } from './viewer_notice'
import { WhoScreen } from './who.screen'

/**
 * Frame of a tree, `/t/:slug`: the passphrase while it is locked, its pages
 * and the navigation once it is open. One address for both, so a family has
 * a single link.
 */
@Component({
  selector: 'app-tree',
  imports: [
    MoreSheet,
    NewBuildNotice,
    OldAppNotice,
    RouterLink,
    RouterOutlet,
    RtBottomNavComponent,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPageComponent,
    ShareSheet,
    TranslocoPipe,
    UnlockScreen,
    ViewerNotice,
    WhoScreen,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page [dimmed]="moreIsOpen() || shareIsOpen()">
      <!-- A copy too old for the tree has a notice of its own, with the same way out. -->
      @if (!store.appIsTooOld()) {
        <app-new-build-notice />
      }
      @switch (gate.screen()) {
        @case ('loading') {
          <rt-loading-state data-testid="tree.loading" [label]="'tree.loading' | transloco" />
        }
        @case ('unlock') {
          <app-unlock-screen />
        }
        @case ('tree') {
          @if (store.appIsTooOld() && updater.status() === 'unavailable') {
            <app-old-app-notice />
          }
          @if (pagesAreShown()) {
            @if (store.isSeenAsSomeoneElse()) {
              <app-viewer-notice />
            }
            <router-outlet
              #outlet="outlet"
              (activate)="view.set(outlet.activatedRouteData['view'])"
              (deactivate)="view.set(null)"
            />
          } @else {
            <!-- Before any page, whatever the address: the page it asks for comes after the answer. -->
            <app-who-screen [question]="question()" (declined)="dropInvitation()" />
          }
        }
        @case ('not_found') {
          <rt-empty-state
            data-testid="tree.notFound"
            [level]="1"
            [heading]="'tree.notFoundTitle' | transloco"
            [text]="'tree.notFoundText' | transloco"
          >
            <a rt-list-row routerLink="/" icon="house" [heading]="'tree.goHome' | transloco"></a>
          </rt-empty-state>
        }
        @case ('empty') {
          <rt-empty-state
            data-testid="tree.empty"
            icon="hourglass"
            [level]="1"
            [heading]="'tree.emptyTitle' | transloco"
            [text]="'tree.emptyText' | transloco"
          >
            <button rt-button type="button" (click)="retry()">
              {{ 'tree.retry' | transloco }}
            </button>
          </rt-empty-state>
        }
        @case ('offline') {
          <rt-empty-state
            data-testid="tree.offline"
            icon="circle-alert"
            [level]="1"
            [heading]="'tree.offlineTitle' | transloco"
            [text]="'tree.offlineText' | transloco"
          >
            <button rt-button type="button" (click)="retry()">
              {{ 'tree.retry' | transloco }}
            </button>
          </rt-empty-state>
        }
        @case ('app_too_old') {
          @if (updater.status() === 'unavailable') {
            <rt-empty-state
              data-testid="tree.oldApp"
              icon="hourglass"
              [level]="1"
              [heading]="'tree.oldAppTitle' | transloco"
              [text]="'tree.oldAppText' | transloco"
            >
              <button rt-button type="button" (click)="updater.reload()">
                {{ 'tree.reload' | transloco }}
              </button>
            </rt-empty-state>
          } @else {
            <rt-loading-state data-testid="tree.updating" [label]="'tree.updating' | transloco" />
          }
        }
        @case ('failed') {
          <rt-empty-state
            data-testid="tree.failed"
            icon="circle-alert"
            [level]="1"
            [heading]="'tree.failedTitle' | transloco"
            [text]="'tree.failedText' | transloco"
          >
            <button rt-button type="button" (click)="retry()">
              {{ 'tree.retry' | transloco }}
            </button>
          </rt-empty-state>
        }
      }
      @if (gate.screen() === 'unlock') {
        <rt-note rtPageFoot icon="lock" [text]="'unlock.private' | transloco" />
      }
      @if (pagesAreShown()) {
        <rt-bottom-nav
          data-testid="nav"
          [label]="'nav.label' | transloco"
          [items]="[
            { path: home(), label: ('nav.home' | transloco), icon: 'house', exact: true },
            {
              path: thread(),
              label: ('nav.thread' | transloco),
              icon: 'git-commit-vertical',
            },
            { path: fan(), label: ('nav.fan' | transloco), icon: 'target' },
            { path: search(), label: ('nav.search' | transloco), icon: 'search' },
            {
              action: 'more',
              label: ('nav.more' | transloco),
              icon: 'ellipsis',
              expanded: moreIsOpen(),
            },
          ]"
          (act)="more.set(true)"
        />
      }
    </rt-page>
    @if (pagesAreShown()) {
      <app-more-sheet [(open)]="more" />
      <app-share-sheet [slug]="slug()" />
    }
  `,
})
export default class TreeLayout {
  protected readonly gate = inject(TreeGate)
  protected readonly store = inject(TreeStore)
  protected readonly updater = inject(AppUpdater)

  private readonly sharing = inject(CardSharing)
  private readonly router = inject(Router)

  /** From the address. */
  readonly slug = input.required<string>()

  /** From the query: whom a link takes its reader for. */
  readonly you = input<unknown>()

  /**
   * From the query: whose descendant a link takes its reader for, through whom and with
   * whom, or how far below. Each is a key of `INVITATION_KEYS`, which no page uses.
   */
  readonly ancestor = input<unknown>()
  readonly generations = input<unknown>()
  readonly through = input<unknown>()
  readonly partner = input<unknown>()

  /** Every key of an invitation that the address has. */
  private readonly said = computed<InvitationQuery>(() => ({
    ...{ you: this.you(), ancestor: this.ancestor(), generations: this.generations() },
    ...{ through: this.through(), partner: this.partner() },
  }))
  private readonly invitation = computed(() => readInvitation(this.said()))
  /** What is asked before the pages; only its answer changes who looks at the tree. */
  protected readonly question = this.store.viewerQuestion(this.invitation)
  /** The tree is open and nothing is left to ask. */
  protected readonly pagesAreShown = computed(
    () => this.gate.screen() === 'tree' && this.question().kind === 'none'
  )
  /** Closed again whenever the pages come or go: the sheet leaves with them and cannot say so. */
  protected readonly more = linkedSignal({ source: this.pagesAreShown, computation: () => false })
  protected readonly moreIsOpen = computed(() => this.more() && this.pagesAreShown())
  protected readonly shareIsOpen = computed(
    () => this.sharing.card() !== null && this.pagesAreShown()
  )
  protected readonly home = computed(() => treePath(this.slug()))
  protected readonly thread = computed(() => `${this.home()}/${THREAD_PATH}`)
  protected readonly fan = computed(() => fanPath(this.slug()))
  protected readonly search = computed(() => `${this.home()}/${SEARCH_PATH}`)

  /** Key of what the page on screen shows. */
  protected readonly view = signal<string | null>(null)
  private readonly viewTitle = translateSignal(computed(() => this.view() ?? 'app.name'))

  constructor() {
    inject(ScrollReturn)
    // Reads who has a portrait as soon as the tree is there, whatever page is first.
    inject(PortraitStore)
    // Counts the pages behind from the first one.
    inject(WayBack)
    const title = inject(Title)
    const outside = title.getTitle()
    // The tab, its history and whoever looks over a shoulder: no person is named there.
    effect(() => {
      const isOpen = this.pagesAreShown() && this.view() !== null
      const parts = [isOpen ? this.viewTitle() : '', this.gate.treeName().trim()]
      title.setTitle(parts.filter((part) => part !== '').join(' · ') || outside)
    })
    inject(DestroyRef).onDestroy(() => title.setTitle(outside))
    effect(() => {
      const slug = this.slug()
      untracked(() => {
        this.more.set(false)
        this.sharing.close()
        void this.gate.open(slug)
      })
    })
    // An open card speaks of the tree and the viewer it was made from, and of none after them.
    effect(() => {
      this.store.version()
      this.store.viewer()
      this.store.descendantViewer()
      this.gate.screen()
      untracked(() => this.sharing.close())
    })
    // An invitation with nothing to ask has done its part, and so has a key that is none.
    // A saved copy may not have its person yet: the key waits for what the server says.
    effect(() => {
      const isSettled = this.gate.screen() === 'tree' && !this.store.fromCache()
      const { kind } = this.question()
      const isAsked = kind === 'invited' || kind === 'invitedDescendant'
      if (isSettled && carriesInvitation(this.said()) && !isAsked) {
        untracked(() => this.dropInvitation())
      }
    })
  }

  /** Out of the address, in the same entry of the history: asked once, it is not asked again. */
  protected dropInvitation(): void {
    void this.router.navigate([], {
      queryParams: withoutInvitation(),
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll: 'manual',
    })
  }

  protected retry(): void {
    void this.gate.open(this.slug())
  }
}
