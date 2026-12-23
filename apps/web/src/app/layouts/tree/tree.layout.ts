import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core'
import { RouterLink, RouterOutlet } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { TreeGate } from '../../core/tree/tree_gate'
import { THREAD_PATH } from '../../domain/thread/thread_path'
import { RtBottomNavComponent } from '../../shared/ui/bottom-nav/bottom-nav.component'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPageComponent } from '../../shared/ui/page/page.component'
import { MoreSheet } from './more.sheet'
import { UnlockScreen } from './unlock.screen'

/**
 * Frame of a tree, `/t/:slug`: the passphrase while it is locked, its pages
 * and the navigation once it is open. One address for both, so a family has
 * a single link.
 */
@Component({
  selector: 'app-tree',
  imports: [
    MoreSheet,
    RouterLink,
    RouterOutlet,
    RtBottomNavComponent,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtPageComponent,
    TranslocoPipe,
    UnlockScreen,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-page [dimmed]="moreIsOpen()">
      @switch (gate.screen()) {
        @case ('loading') {
          <rt-loading-state data-testid="tree.loading" [label]="'tree.loading' | transloco" />
        }
        @case ('unlock') {
          <app-unlock-screen />
        }
        @case ('tree') {
          <router-outlet />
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
    }
  `,
})
export default class TreeLayout {
  protected readonly gate = inject(TreeGate)

  /** From the address. */
  readonly slug = input.required<string>()

  protected readonly more = signal(false)
  /** A tree that closes by itself takes its sheet with it. */
  protected readonly moreIsOpen = computed(() => this.more() && this.gate.screen() === 'tree')
  protected readonly home = computed(() => `/t/${encodeURIComponent(this.slug())}`)
  protected readonly thread = computed(() => `${this.home()}/${THREAD_PATH}`)

  constructor() {
    effect(() => {
      const slug = this.slug()
      untracked(() => {
        this.more.set(false)
        void this.gate.open(slug)
      })
    })
  }

  protected retry(): void {
    void this.gate.open(this.slug())
  }
}
