import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { lastValue } from '../../core/last_value'
import { TreeStore } from '../../core/tree/tree.store'
import { treeEngineErrorCode } from '../../core/tree/tree_engine_error'
import { pathChoiceQuery, readPathChoice } from '../../domain/tree/path_choice'
import { SEARCH_PATH, treePath } from '../../domain/address/tree_path'
import { BackButton } from '../../layouts/people/back_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { PersonView } from './person_view'

/** Everything about one person: `/t/:slug/persona/:personId`. */
@Component({
  selector: 'app-person',
  imports: [
    BackButton,
    PersonView,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtStackComponent,
    TranslocoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <rt-stack gap="sm">
      <app-back-button />
      @if (person.error()) {
        @if (isUnknown()) {
          <rt-empty-state
            data-testid="person.unknown"
            icon="file-question-mark"
            [level]="1"
            [heading]="'person.unknownTitle' | transloco"
            [text]="'person.unknownText' | transloco"
          >
            <a
              rt-list-row
              icon="search"
              [routerLink]="search()"
              [heading]="'search.title' | transloco"
            ></a>
          </rt-empty-state>
        } @else {
          <rt-empty-state
            data-testid="person.failed"
            icon="circle-alert"
            [level]="1"
            [heading]="'tree.failedTitle' | transloco"
            [text]="'tree.failedText' | transloco"
          >
            <button rt-button type="button" (click)="store.restart()">
              {{ 'tree.retry' | transloco }}
            </button>
          </rt-empty-state>
        }
      } @else {
        <!-- Another person starts over: nothing stays open from the one before. -->
        @for (sheet of sheets(); track sheet.id) {
          <app-person-view
            [sheet]="sheet"
            [selectedPath]="selectedPath()"
            (choosePath)="choosePath($event)"
          />
        } @empty {
          <rt-loading-state data-testid="person.loading" [label]="'person.loading' | transloco" />
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="person.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      }
    </rt-stack>
  `,
})
export default class PersonPage {
  protected readonly store = inject(TreeStore)
  private readonly router = inject(Router)

  // From the address.
  readonly personId = input.required<string>()
  readonly path = input<unknown>()

  protected readonly person = this.store.person(() => this.personId())
  private readonly shown = lastValue(this.person)
  protected readonly sheets = computed(() => {
    const sheet = this.shown()
    return sheet === undefined ? [] : [sheet]
  })
  protected readonly isUnknown = computed(
    () => treeEngineErrorCode(this.person.error()) === 'E_UNKNOWN_PERSON'
  )
  protected readonly search = computed(() => `${treePath(this.store.slug() ?? '')}/${SEARCH_PATH}`)
  protected readonly selectedPath = computed(() =>
    readPathChoice(this.path(), this.shown()?.examplePaths.length ?? 0)
  )

  constructor() {
    effect(() => {
      if (this.person.hasValue()) this.store.personSeen(this.person.value().id)
    })
  }

  protected choosePath(choice: number | null): void {
    void this.router.navigate([], {
      queryParams: pathChoiceQuery(choice),
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
