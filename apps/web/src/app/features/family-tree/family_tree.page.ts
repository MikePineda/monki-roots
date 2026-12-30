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
import { PageHead } from '../../layouts/page_head/page_head'
import { HowToRead } from '../../layouts/reading/how_to_read'
import { chosenPerson } from '../../layouts/people/chosen_person'
import { RtButtonComponent } from '../../shared/ui/button/button.component'
import { RtEmptyStateComponent } from '../../shared/ui/empty-state/empty-state.component'
import type { TreeMark } from '../../shared/ui/family-tree/family-tree-marks'
import type { TreeWindow } from '../../shared/ui/family-tree/family-tree-window'
import { RtFamilyTreeComponent } from '../../shared/ui/family-tree/family-tree.component'
import { RtListRowComponent } from '../../shared/ui/list-row/list-row.component'
import { RtLoadingStateComponent } from '../../shared/ui/loading-state/loading-state.component'
import { RtNoteComponent } from '../../shared/ui/note/note.component'
import { RtPersonPanelComponent } from '../../shared/ui/person-panel/person-panel.component'
import { RtPersonPeekComponent } from '../../shared/ui/person-peek/person-peek.component'
import { RtSplitComponent } from '../../shared/ui/split/split.component'
import { RtStackComponent } from '../../shared/ui/stack/stack.component'
import { RtStageFrameComponent } from '../../shared/ui/stage-frame/stage-frame.component'
import { RtStepperComponent } from '../../shared/ui/stepper/stepper.component'
import { RtTextDirective } from '../../shared/ui/text/text.directive'
import { RtViewerRowComponent } from '../../shared/ui/viewer-row/viewer-row.component'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import { FamilyTreeOptions } from './family_tree_options'
import { FamilyTreeTable } from './family_tree_table'
import { FamilyTreeTexts, markId } from './family_tree_texts'
import { FamilyTreeWindows } from './family_tree_windows'
import { GrowingTree } from './growing_tree'
import { OtherParentsSheet } from './other_parents_sheet'

/**
 * The classic family tree, `/t/:slug/mi-gente/arbol`: faces joined by lines around the viewer or
 * whoever is in `?focus=`. Another focus is another page, so going back walks back.
 *
 * Whoever is in the middle, unless it is the viewer, is the person who was chosen: a phone
 * says who they are over the foot of the drawing, a desktop beside it. `?look=table` is the
 * list of everybody: a mode of the page on a phone, a tab of the panel on a desktop.
 */
@Component({
  selector: 'app-family-tree',
  imports: [
    HowToRead,
    PageHead,
    FamilyTreeOptions,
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
    RtPersonPanelComponent,
    RtPersonPeekComponent,
    RtSplitComponent,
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
      <rt-stack fill gap="sm">
        <app-page-head
          [heading]="'familyTree.title' | transloco"
          [lead]="
            isAlone()
              ? undefined
              : ((choice().look === 'table' ? 'familyTree.leadTable' : 'familyTree.lead')
                | transloco)
          "
          [options]="!isAlone()"
        >
          <app-family-tree-options
            [look]="choice().look"
            [chart]="choice().look === 'chart' ? chart() : undefined"
            (lookChange)="choose({ look: $event })"
          />
        </app-page-head>
        @if (isAlone()) {
          <rt-empty-state
            data-testid="familyTree.empty"
            [heading]="(isTheirs() ? 'fan.emptyTitle' : 'fan.emptyTitleOther') | transloco"
            [text]="'fan.emptyText' | transloco"
          />
        } @else {
          <rt-split kind="panel" [phone]="choice().look === 'table' ? 'side' : 'main'">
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
                [trailLabel]="'familyTree.trail' | transloco"
                [generationLabel]="texts.generation"
                [known]="known()"
                [higherLabel]="texts.higher"
                [wholeLabel]="'familyTree.seeAll' | transloco"
                [wholeScreenLabel]="'stage.whole' | transloco"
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
                @if (choice().look === 'chart') {
                  <ng-container [ngTemplateOutlet]="depth" />
                }
              </rt-family-tree>
              @if (peeked(); as person) {
                <rt-person-peek
                  data-testid="familyTree.peek"
                  [label]="'person.chosen' | transloco"
                  [name]="person.name"
                  [face]="person.face"
                  [detail]="person.detail"
                  [relation]="person.relation"
                  [branch]="person.branch"
                  [legendary]="person.legendary ?? false"
                  [closeLabel]="'more.dismiss' | transloco"
                  (dismiss)="dismissed.set(true)"
                >
                  <a
                    rt-button
                    variant="primary"
                    data-testid="familyTree.peek.page"
                    [routerLink]="pageOf(person.id)"
                    >{{ 'fan.seePerson' | transloco }}</a
                  >
                </rt-person-peek>
              }
            </rt-stage-frame>
            <app-how-to-read rtSplitSide at="side" page="familyTree" />
            <rt-person-panel
              rtSplitSide
              data-testid="familyTree.panel"
              [label]="'person.panel' | transloco"
              [personLabel]="chosen()?.givenName ?? ('person.panelTab' | transloco)"
              [listLabel]="'person.everybody' | transloco"
              [person]="chosen()"
              [nobodyHeading]="'person.nobodyTitle' | transloco"
              [nobodyText]="'person.nobodyText' | transloco"
              [seeListLabel]="'person.seeEverybody' | transloco"
              [view]="choice().look === 'table' ? 'list' : 'person'"
              (viewChange)="choose({ look: $event === 'list' ? 'table' : 'chart' })"
              (choose)="refocus($event)"
            >
              @if (chosen(); as person) {
                <ng-container ngProjectAs="[rtPanelActions]">
                  <a
                    rt-button
                    variant="primary"
                    data-testid="familyTree.panel.page"
                    [routerLink]="pageOf(person.id)"
                    >{{ 'fan.seePerson' | transloco }}</a
                  >
                  <button
                    rt-button
                    type="button"
                    variant="text"
                    data-testid="familyTree.panel.back"
                    (click)="refocus(store.viewer())"
                  >
                    {{ 'fan.backToYou' | transloco }}
                  </button>
                </ng-container>
              }
              @if (choice().look === 'table') {
                <rt-stack rtPanelList gap="sm">
                  <ng-container [ngTemplateOutlet]="depth" />
                  <app-family-tree-table
                    [tree]="tree"
                    [slug]="slug()"
                    (refocus)="refocus($event)"
                    (openBranch)="openBranch($event)"
                    (parents)="parentsOf.set($event)"
                    (travel)="growing.openWayTo($event)"
                  />
                </rt-stack>
              }
            </rt-person-panel>
          </rt-split>
        }
        <!-- Below the drawing, which stays where it is while the focus changes. -->
        <rt-stack shown="phone" gap="sm">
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
          @if (!isAlone() && known() > choice().gen) {
            <p rtText="label" data-testid="familyTree.known">
              {{ texts.counted('familyTree.known', known()) }}
            </p>
          }
        </rt-stack>
        @if (!isAlone() && choice().look === 'chart') {
          <app-how-to-read at="page" page="familyTree" />
        }
        @if (!isAlone() && choice().open.length > 0) {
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
        @if (store.staleReason(); as reason) {
          <rt-note
            icon="hourglass"
            data-testid="familyTree.stale"
            [text]="(reason === 'offline' ? 'tree.staleOffline' : 'tree.staleFailed') | transloco"
          />
        }
      </rt-stack>
      <!-- With what the page shows: also while the drawing has the whole screen. -->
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
  protected readonly chart = viewChild(RtFamilyTreeComponent)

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
  /** Whoever is in the middle, once somebody chose them: "you" are where it starts. */
  protected readonly chosen = chosenPerson(() => {
    const id = this.centre()?.id
    return id === undefined || this.isTheirs() || deviceOnlyKind(id) !== null ? null : id
  })
  /** Closed for this one: the next one is shown again. */
  protected readonly dismissed = linkedSignal<unknown, boolean>({
    source: () => this.chosen()?.id,
    computation: () => false,
  })
  protected readonly peeked = computed(() => (this.dismissed() ? null : this.chosen()))
  protected readonly isAlone = computed(() => this.tree()?.persons.length === 1)
  protected readonly relation = computed(() => {
    const { kinship, reliability } = this.centre()!
    const { phrases } = this.texts
    const legendary = reliability === 'legendary'
    return phrases.say(
      kinshipSentence(kinship, { grandparent: null, legendary }, phrases.language())
    )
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
    if (key !== this.centre()?.id) return this.refocus(key, { look: 'chart' })
    const page = personPath(this.slug(), key)
    if (page !== null) void this.router.navigateByUrl(page)
  }

  protected pageOf(personId: string): string | null {
    return personPath(this.slug(), personId)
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

  /**
   * Somebody else in the middle is another page: going back returns to this one. Whoever is
   * pressed in the drawing is what one looks at next, and no longer the list beside it.
   */
  protected refocus(personId: string | null, change: Partial<FamilyTreeChoice> = {}): void {
    const focus = personId === this.store.viewer() ? null : personId
    void this.router.navigate([], {
      queryParams: familyTreeQuery({ ...this.choice(), ...change, focus, open: [] }),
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
