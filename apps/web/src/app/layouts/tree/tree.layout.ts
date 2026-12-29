import { NgComponentOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core'
import { Title } from '@angular/platform-browser'
import { Router, RouterLink, RouterOutlet } from '@angular/router'
import { TranslocoPipe, translateSignal } from '@jsverse/transloco'
import { AppUpdater } from '../../core/app_update/app_updater'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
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
import { DESTINATIONS, destinationPath } from '../../domain/address/destination'
import { treePath } from '../../domain/address/tree_path'
import { RtAppFrameComponent } from '../../shared/ui/app-frame/app-frame.component'
import { RtBottomNavComponent } from '../../shared/ui/bottom-nav/bottom-nav.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import type { Destination } from '../../shared/ui/destination/destination'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtFirstVisitFrameComponent } from '../../shared/ui/first-visit-frame/first-visit-frame.component'
import type { IconName } from '../../shared/ui/icon/icon-names'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtRailActionComponent } from '../../shared/ui/rail/rail-action.component'
import { RtRailComponent } from '../../shared/ui/rail/rail.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { NewBuildNotice } from '../new_build/new_build_notice'
import { TreeTour } from '../tour/tree_tour'
import { ShareSheet } from '../sharing/share_sheet'
import { OldAppNotice } from './old_app_notice'
import { TopLine } from './top_line'
import { UnlockScreen } from './unlock.screen'
import { WhoScreen } from './who.screen'

const ICONS: Record<(typeof DESTINATIONS)[number], IconName> = {
  home: 'house',
  people: 'users',
  places: 'map',
  time: 'hourglass',
  surnames: 'signature',
}

/**
 * Frame of a tree, `/t/:slug`. One address for the door and for what is behind it, so a
 * family has a single link.
 *
 * - Once the tree is open and nothing is left to ask, its pages run in the frame of the app
 *   (`rt-app-frame`): the rail of a desktop or the bottom navigation of a phone, with the
 *   five destinations, and the top line with who looks and the search.
 * - Before that (the passphrase, the question of a first visit, a tree that cannot be
 *   shown) there is no navigation and no top line: the frame of the first visit.
 */
@Component({
  selector: 'app-tree',
  imports: [
    NewBuildNotice,
    NgComponentOutlet,
    OldAppNotice,
    RouterLink,
    RouterOutlet,
    RtAppFrameComponent,
    RtBottomNavComponent,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFirstVisitFrameComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtRailActionComponent,
    RtRailComponent,
    RtStackComponent,
    ShareSheet,
    TopLine,
    TranslocoPipe,
    UnlockScreen,
    WhoScreen,
  ],
  providers: [PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pagesAreShown()) {
      <rt-app-frame [skipLabel]="'nav.skip' | transloco" [column]="!wide()" [ownTop]="searching()">
        <rt-rail
          rtFrameRail
          data-testid="rail"
          [label]="'nav.label' | transloco"
          [treeLabel]="'nav.tree' | transloco"
          [treeName]="gate.treeName()"
          [items]="destinations()"
          [note]="'nav.private' | transloco"
        >
          <button
            rt-rail-action
            type="button"
            icon="compass"
            aria-haspopup="dialog"
            data-testid="rail.tour"
            (click)="tour.start()"
          >
            {{ 'tour.action' | transloco }}
          </button>
        </rt-rail>
        <app-top-line rtFrameTopLine data-testid="topLine" [searching]="searching()" />
        <div rtFrameNotice>
          <div aria-live="polite">
            @if (tour.failed()) {
              <rt-note
                icon="circle-alert"
                data-testid="tour.failed"
                [text]="'tour.failed' | transloco"
              />
            }
          </div>
          <!-- A copy too old for the tree has a notice of its own, with the same way out. -->
          @if (!store.appIsTooOld()) {
            <app-new-build-notice />
          } @else if (updater.status() === 'unavailable') {
            <app-old-app-notice />
          }
        </div>
        <!-- No gap: the outlet is an element of its own before the page, and an empty one. -->
        <rt-stack fill gap="none">
          <router-outlet
            #outlet="outlet"
            (activate)="shown(outlet.activatedRouteData)"
            (deactivate)="view.set(null)"
          />
        </rt-stack>
        <rt-bottom-nav
          rtFrameNav
          data-tour="places"
          data-testid="nav"
          [label]="'nav.label' | transloco"
          [items]="destinations()"
        />
      </rt-app-frame>
      <app-share-sheet [slug]="slug()" />
      <ng-container *ngComponentOutlet="tour.view()" />
    } @else {
      <rt-first-visit-frame>
        <rt-stack gap="md">
          @if (!store.appIsTooOld()) {
            <app-new-build-notice />
          }
          @switch (gate.screen()) {
            @case ('loading') {
              <rt-loading-state data-testid="tree.loading" [label]="'tree.loading' | transloco" />
            }
            @case ('unlock') {
              <app-unlock-screen />
              <rt-note icon="lock" [text]="'unlock.private' | transloco" />
            }
            @case ('tree') {
              @if (store.appIsTooOld() && updater.status() === 'unavailable') {
                <app-old-app-notice />
              }
              <!-- Before any page, whatever the address: the page it asks for comes after the answer. -->
              <app-who-screen [question]="question()" (declined)="dropInvitation()" />
            }
            @case ('not_found') {
              <rt-empty-state
                data-testid="tree.notFound"
                [level]="1"
                [heading]="'tree.notFoundTitle' | transloco"
                [text]="'tree.notFoundText' | transloco"
              >
                <a
                  rt-list-row
                  routerLink="/"
                  icon="house"
                  [heading]="'tree.goHome' | transloco"
                ></a>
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
                <rt-loading-state
                  data-testid="tree.updating"
                  [label]="'tree.updating' | transloco"
                />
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
        </rt-stack>
      </rt-first-visit-frame>
    }
  `,
})
export default class TreeLayout {
  protected readonly gate = inject(TreeGate)
  protected readonly store = inject(TreeStore)
  protected readonly updater = inject(AppUpdater)
  protected readonly tour = inject(TreeTour)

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
  private readonly texts = inject(PhraseTexts)
  /** The five destinations, for the rail and for the bottom navigation: the same ones. */
  protected readonly destinations = computed<Destination[]>(() => {
    const tree = treePath(this.slug())
    return DESTINATIONS.map((id) => {
      const path = destinationPath(id)
      return {
        ...{ id, icon: ICONS[id], label: this.texts.key(`nav.${id}`) },
        // Every mode of a destination is under its first word; the first page is the tree itself.
        path: path === '' ? tree : `${tree}/${path.split('/')[0]}`,
        question: this.texts.key(`nav.question.${id}`),
        exact: path === '',
      }
    })
  })

  /** Key of what the page on screen shows. */
  protected readonly view = signal<string | null>(null)
  /**
   * Whether the page on screen was drawn for the width of a desktop (`wide` in its route).
   * The others keep the one column of a phone there, until their own redesign.
   */
  protected readonly wide = signal(false)
  /**
   * Whether the page on screen is the one that searches (`searches` in its route): its field
   * is the only one, and on a phone it stands in place of the top line.
   */
  protected readonly searching = signal(false)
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

  protected shown(data: Record<string, unknown>): void {
    this.view.set((data['view'] as string | undefined) ?? null)
    this.wide.set(data['wide'] === true)
    this.searching.set(data['searches'] === true)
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
