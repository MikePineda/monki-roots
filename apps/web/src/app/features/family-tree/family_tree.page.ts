import { NgTemplateOutlet } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core'
import { Router, RouterLink } from '@angular/router'
import { TranslocoPipe } from '@jsverse/transloco'
import { PhraseTexts } from '../../core/i18n/phrase_texts'
import { TreeStore } from '../../core/tree/tree.store'
import { treeEngineErrorCode } from '../../core/tree/tree_engine_error'
import type { FamilyTreePerson } from '../../core/tree/tree_view_models'
import { personPath } from '../../domain/address/person_path'
import { familyTreePath } from '../../domain/address/tree_path'
import { LEAST_TREE_GENERATIONS, MOST_TREE_GENERATIONS } from '../../domain/family_tree/family_tree'
import {
  familyTreeQuery,
  readFamilyTreeAddress,
  type FamilyTreeChoice,
} from '../../domain/family_tree/family_tree_address'
import { placeAlong, withOpening } from '../../domain/family_tree/tree_opening'
import { kinshipSentence } from '../../domain/tree/kinship_phrase'
import { BackButton } from '../../layouts/people/back_button'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import type { TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import type { TreeWindow } from '../../shared/ui/family-tree/family-tree-window'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtSegmentedControlComponent } from '../../shared/ui/segmented-control/segmented-control.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtStepperComponent } from '../../shared/ui/stepper/stepper.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { deviceOnlyKind, shareablePersonId } from '../../domain/tree/device_only_person'
import { FamilyTreeTable } from './family_tree_table'
import { FamilyTreeTexts, markId } from './family_tree_texts'
import { FamilyTreeWindows } from './family_tree_windows'
import { GrowingTree } from './growing_tree'
import { OtherParentsSheet } from './other_parents_sheet'

/**
 * The classic family tree, `/t/:slug/arbol`: cards joined by lines around the viewer or
 * whoever is in `?focus=`. Another focus is another page, so going back walks back.
 */
@Component({
  selector: 'app-family-tree',
  imports: [
    BackButton,
    FamilyTreeTable,
    NgTemplateOutlet,
    OtherParentsSheet,
    RouterLink,
    RtButtonComponent,
    RtEmptyStateComponent,
    RtFamilyTreeComponent,
    RtListRowComponent,
    RtLoadingStateComponent,
    RtNoteComponent,
    RtSegmentedControlComponent,
    RtStackComponent,
    RtStageFrameComponent,
    RtStepperComponent,
    RtTextDirective,
    RtViewerRowComponent,
    TranslocoPipe,
  ],
  providers: [FamilyTreeTexts, PhraseTexts],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (answer.error() && isUnknown()) {
      <rt-empty-state
        data-testid="familyTree.unknown"
        icon="file-question-mark"
        [level]="1"
        [heading]="'person.unknownTitle' | transloco"
        [text]="'fan.unknownText' | transloco"
      >
        <a
          rt-list-row
          icon="target"
          [routerLink]="home()"
          [heading]="'fan.backToYou' | transloco"
        ></a>
      </rt-empty-state>
    } @else if (answer.error()) {
      <rt-empty-state
        data-testid="familyTree.failed"
        icon="circle-alert"
        [level]="1"
        [heading]="'tree.failedTitle' | transloco"
        [text]="'tree.failedText' | transloco"
      >
        <button rt-button type="button" (click)="store.restart()">
          {{ 'tree.retry' | transloco }}
        </button>
      </rt-empty-state>
    } @else if (tree(); as tree) {
      <rt-stack gap="sm" [dimmed]="parentsOf() !== null">
        <app-back-button />
        <h1 rtText="display">{{ 'familyTree.title' | transloco }}</h1>
        @if (isAlone()) {
          <rt-empty-state
            data-testid="familyTree.empty"
            [heading]="(isTheirs() ? 'fan.emptyTitle' : 'fan.emptyTitleOther') | transloco"
            [text]="'fan.emptyText' | transloco"
          />
        } @else {
          <rt-segmented-control
            testId="familyTree.view"
            [label]="'fan.view' | transloco"
            [options]="[
              { value: 'chart', label: ('familyTree.chart' | transloco) },
              { value: 'table', label: ('fan.table' | transloco) },
            ]"
            [value]="choice().look"
            (valueChange)="choose({ look: $event })"
          />
          @if (choice().look === 'chart') {
            <rt-stage-frame
              [enterLabel]="'stage.enter' | transloco"
              [leaveLabel]="'stage.leave' | transloco"
            >
              <rt-family-tree
                data-testid="familyTree.chart"
                [drawing]="drawing()"
                [window]="window()"
                [label]="'familyTree.chartLabel' | transloco: { name: texts.name(centre()!) }"
                [keysLabel]="'familyTree.keys' | transloco"
                [openLabel]="hasPage() ? ('fan.seePerson' | transloco) : ''"
                [trailLabel]="'familyTree.trail' | transloco"
                [generationLabel]="texts.generation"
                [known]="known()"
                [higherLabel]="texts.higher"
                [wholeLabel]="'familyTree.whole' | transloco"
                [focusLabel]="'familyTree.toFocus' | transloco"
                [zoomInLabel]="'fan.zoomIn' | transloco"
                [zoomOutLabel]="'fan.zoomOut' | transloco"
                (choose)="press($event)"
                (act)="showParents($event.mark.key)"
                [growLabel]="'familyTree.grow' | transloco"
                [rulerLabel]="ruler()"
                [busy]="growing.isBusy()"
                [note]="growing.isFull() ? ('familyTree.full' | transloco) : null"
                [news]="news()"
                (windowChange)="keep($event)"
                (rest)="growing.rest($event)"
                (travel)="growing.openWayTo($event)"
              >
                <ng-container [ngTemplateOutlet]="depth" />
              </rt-family-tree>
            </rt-stage-frame>
          } @else {
            <ng-container [ngTemplateOutlet]="depth" />
          }
        }
        <!-- Below the drawing, which stays where it is while the focus changes. -->
        @if (!isTheirs()) {
          <rt-viewer-row
            data-testid="familyTree.focus"
            [label]="'familyTree.startsFrom' | transloco"
            [name]="texts.name(centre()!)"
            [action]="'fan.backToYou' | transloco"
            (act)="refocus(store.viewer())"
          />
          <p rtText="body" data-testid="familyTree.relation">{{ relation() }}</p>
        }
        @if (!isAlone()) {
          @if (known() > choice().gen) {
            <p rtText="label" data-testid="familyTree.known">
              {{ texts.counted('familyTree.known', known()) }}
            </p>
          }
          @if (choice().open.length > 0) {
            <rt-stack direction="row">
              <button
                rt-button
                type="button"
                variant="text"
                data-testid="familyTree.close"
                (click)="closeBranches()"
              >
                {{ 'familyTree.closeBranches' | transloco }}
              </button>
            </rt-stack>
          }
          @if (choice().look === 'chart') {
            <p rtText="label">{{ 'familyTree.help' | transloco }}</p>
          } @else {
            <app-family-tree-table
              [tree]="tree"
              [slug]="slug()"
              (refocus)="refocus($event)"
              (openBranch)="openBranch($event)"
              (parents)="parentsOf.set($event)"
              (travel)="growing.openWayTo($event)"
            />
          }
        }
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="familyTree.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
      <!-- With the drawing also while it has the whole screen. -->
      <ng-template #depth>
        <rt-stepper
          data-testid="familyTree.generations"
          [label]="'familyTree.generationsLabel' | transloco"
          [text]="texts.counted('familyTree.generations', choice().gen)"
          [lessLabel]="'familyTree.fewer' | transloco"
          [moreLabel]="'familyTree.moreGenerations' | transloco"
          [least]="leastGenerations"
          [most]="mostGenerations"
          [value]="choice().gen"
          (valueChange)="choose({ gen: $event })"
        />
      </ng-template>
      <app-other-parents-sheet
        [child]="parentsOf()"
        (choose)="refocus($event)"
        (dismiss)="parentsOf.set(null)"
      />
    } @else {
      <rt-loading-state
        data-testid="familyTree.loading"
        [label]="'familyTree.loading' | transloco"
      />
    }
  `,
})
export default class FamilyTreePage {
  protected readonly store = inject(TreeStore)
  protected readonly texts = inject(FamilyTreeTexts)
  private readonly router = inject(Router)
  private readonly windows = inject(FamilyTreeWindows)

  private readonly frame = viewChild(RtStageFrameComponent)
  private readonly chart = viewChild(RtFamilyTreeComponent)

  protected readonly leastGenerations = LEAST_TREE_GENERATIONS
  protected readonly mostGenerations = MOST_TREE_GENERATIONS

  // From the query of the address: see `family_tree_address.ts`. `focus` is somebody's id.
  readonly focus = input<unknown>()
  readonly gen = input<unknown>()
  readonly look = input<unknown>()
  readonly open = input<unknown>()

  protected readonly choice = computed(() =>
    readFamilyTreeAddress({
      ...{ focus: this.focus(), gen: this.gen(), look: this.look(), open: this.open() },
    })
  )

  private readonly asked = computed(() => {
    const { focus, gen, open } = this.choice()
    const focusId = focus ?? this.store.viewer()
    return focusId === null ? undefined : { focusId, generations: gen, open }
  })
  protected readonly answer = this.store.familyTree(() => this.asked())
  protected readonly growing = new GrowingTree(
    ...([this.store, this.windows, this.answer, () => this.asked()] as const),
    () => this.chart()?.isAtRest() ?? false
  )
  /** The tree before stays until the next one is ready. */
  protected readonly tree = this.growing.tree
  protected readonly isUnknown = computed(
    () => treeEngineErrorCode(this.answer.error()) === 'E_UNKNOWN_PERSON'
  )

  protected readonly slug = computed(() => this.store.slug() ?? '')
  protected readonly home = computed(() => familyTreePath(this.slug()))
  protected readonly centre = computed(() => {
    const tree = this.tree()
    return tree?.persons[tree.slots[0].person]
  })
  protected readonly isTheirs = computed(() => this.centre()?.id === this.store.viewer())
  /** Whoever is in the middle has a page to open: a viewer the tree does not have has none. */
  protected readonly hasPage = computed(() => {
    const centre = this.centre()
    return centre !== undefined && shareablePersonId(centre.id) !== null
  })
  protected readonly isAlone = computed(() => this.tree()?.persons.length === 1)
  protected readonly relation = computed(() => {
    const { kinship, reliability } = this.centre()!
    const { phrases } = this.texts
    const legendary = reliability === 'legendary'
    return phrases.say(kinshipSentence(kinship, { branch: null, legendary }, phrases.language()))
  })

  /** Generations above the focus by the longest line, drawn or not. */
  protected readonly known = computed(() => this.centre()?.above ?? 0)

  protected readonly drawing = computed(() => ({
    ...this.texts.drawing(this.tree()!),
    start: this.growing.drawn()!.generations,
    growth: this.growing.revision(),
  }))
  protected readonly ruler = computed(() => this.texts.ruler(this.tree()!))
  /** Said aloud after a step that somebody asked for. */
  protected readonly news = computed(() => {
    const opened = this.growing.opened()
    return opened === null ? '' : this.texts.counted('familyTree.opened', opened)
  })

  /** Whose other parents are listed. It closes when the tree changes. */
  protected readonly parentsOf = linkedSignal<unknown, Pick<FamilyTreePerson, 'id'> | null>({
    source: () => this.growing.drawn(),
    computation: () => null,
  })

  /** What tells this drawing from the ones before and after it. */
  private readonly drawn = computed(() => {
    const { focusId = '', generations = 0, open = [] } = this.asked() ?? {}
    return [focusId, generations, ...open].join('\n')
  })
  protected readonly window = computed(() => this.windows.of(this.drawn()))

  protected keep(window: TreeWindow | null): void {
    // While the next drawing is on its way, this one is no longer the one of the address.
    if (!this.answer.isLoading()) this.windows.keep(this.drawn(), window)
  }

  protected press({ kind, id, key }: TreeMark): void {
    if (kind === 'more') return this.follow(id)
    // A relative who is not in the tree is nobody to start a tree from, and has no page.
    if (deviceOnlyKind(key) === 'between') return
    if (key !== this.centre()?.id) return this.refocus(key)
    const page = personPath(this.slug(), key)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  protected showParents(id: string): void {
    this.parentsOf.set({ id })
  }

  private follow(id: string): void {
    const { slots, persons } = this.tree()!
    const edge = slots.find((slot) => markId(slot) === id)
    if (edge) this.openBranch(placeAlong(edge.number, persons[slots[edge.child].person].climb))
  }

  /** The lines that were followed, and what grew on them and beside them. */
  protected closeBranches(): void {
    this.growing.startAgain()
    this.choose({ open: [] })
  }

  protected openBranch(place: string): void {
    this.choose({ open: withOpening(this.choice().open, place) })
  }

  /** Somebody else in the middle is another page: going back returns to this one. */
  protected refocus(personId: string | null): void {
    const focus = personId === this.store.viewer() ? null : personId
    void this.router.navigate([], {
      queryParams: familyTreeQuery({ ...this.choice(), focus, open: [] }),
      queryParamsHandling: 'merge',
      // Over the whole screen one step back leaves the mode, whoever is in the middle.
      replaceUrl: this.frame()?.isWhole() ?? false,
      scroll: 'manual',
    })
  }

  protected choose(change: Partial<FamilyTreeChoice>): void {
    void this.router.navigate([], {
      queryParams: familyTreeQuery({ ...this.choice(), ...change }),
      queryParamsHandling: 'merge',
      // Going back leaves the page instead of undoing taps one by one.
      replaceUrl: true,
      scroll: 'manual',
    })
  }
}
