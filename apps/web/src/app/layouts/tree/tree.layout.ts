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
import { RouterLink, RouterOutlet } from '@angular/router'
import { TranslocoPipe, translateSignal } from '@jsverse/transloco'
import { AppUpdater } from '../../core/app_update/app_updater'
import { ScrollReturn } from '../../core/navigation/scroll_return'
import { WayBack } from '../../core/navigation/way_back'
import { PortraitStore } from '../../core/portrait/portrait.store'
import { CardSharing } from '../../core/sharing/card_sharing'
import { TreeGate } from '../../core/tree/tree_gate'
import { TreeStore } from '../../core/tree/tree.store'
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
          @if (store.isSeenAsSomeoneElse()) {
            <app-viewer-notice />
          }
          <router-outlet
            #outlet="outlet"
            (activate)="view.set(outlet.activatedRouteData['view'])"
            (deactivate)="view.set(null)"
          />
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
      @if (gate.screen() === 'tree') {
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
    @if (gate.screen() === 'tree') {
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

  /** From the address. */
  readonly slug = input.required<string>()

  private readonly treeIsShown = computed(() => this.gate.screen() === 'tree')
  /** Closed again whenever the tree comes or goes: the sheet leaves with it and cannot say so. */
  protected readonly more = linkedSignal({ source: this.treeIsShown, computation: () => false })
  protected readonly moreIsOpen = computed(() => this.more() && this.treeIsShown())
  protected readonly shareIsOpen = computed(
    () => this.sharing.card() !== null && this.treeIsShown()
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
      const isOpen = this.gate.screen() === 'tree' && this.view() !== null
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
      this.gate.screen()
      untracked(() => this.sharing.close())
    })
  }

  protected retry(): void {
    void this.gate.open(this.slug())
  }
}
