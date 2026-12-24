import { computed, effect, linkedSignal, signal, untracked, type Resource } from '@angular/core'
import type { TreeStore } from '../../core/tree/tree.store'
import type { TreeQueryInput } from '../../core/tree/tree_queries'
import type { FamilyTree, FamilyTreeBranches } from '../../core/tree/tree_view_models'
import {
  BRANCHES_PER_GROWTH,
  foldedGrowth,
  GENERATIONS_PER_GROWTH,
  grownPlaces,
  grownTree,
  growthOver,
  MOST_GROWN_PLACES,
  NO_GROWTH,
  withBranches,
  withSeen,
  type TreeGrowth,
} from '../../domain/family_tree/tree_growth'
import type { TreeRest } from '../../shared/ui/family-tree/family-tree.component'
import type { FamilyTreeWindows } from './family_tree_windows'

/** The first drawing that is on screen: whose it is and how deep it was asked for. */
interface Drawn {
  tree: FamilyTree
  focusId: string
  generations: number
}

type Question = TreeQueryInput<'familyTreeBranches'> & {
  /** Of the drawing it is for. */
  key: string
  /** Somebody waits for it: it does not wait until nothing moves. */
  isAsked: boolean
}

/**
 * The family tree on screen: what the worker drew for the address, and what opened on top of
 * it while somebody moved. One step at a time: a question to the worker, its answer, and only
 * then the next one. What grew is nowhere but in memory.
 */
export class GrowingTree {
  /** The first drawing stays until the next one is ready. */
  readonly drawn: () => Drawn | undefined
  private readonly key = computed(() => {
    const drawn = this.drawn()
    return drawn === undefined ? '' : `${drawn.focusId}\n${drawn.generations}`
  })
  private readonly growth = linkedSignal<string, TreeGrowth>({
    source: () => this.key(),
    computation: (key) => this.windows.growthOf(key) ?? NO_GROWTH,
  })
  private readonly families = computed(() => this.growth().families)

  /** All of it. */
  readonly tree = computed(() => {
    const [drawn, families] = [this.drawn(), this.families()]
    return drawn && grownTree(drawn.tree, growthOver({ ...NO_GROWTH, families }, drawn.tree))
  })
  /** Another number each time that something grew or folded. */
  readonly revision = linkedSignal<unknown, number>({
    source: () => this.families(),
    computation: (_, before) => (before?.value ?? 0) + 1,
  })

  private readonly question = signal<Question | undefined>(undefined)
  private readonly branches: Resource<FamilyTreeBranches | undefined>
  readonly isBusy = computed(() => this.question() !== undefined)
  /** The ceiling is reached, and everything that is open is near the view. */
  readonly isFull = signal(false)
  /** Places that the last step somebody asked for opened. */
  readonly opened = signal<number | null>(null)

  constructor(
    store: TreeStore,
    private readonly windows: FamilyTreeWindows,
    answer: Resource<FamilyTree | undefined>,
    asked: () => { focusId: string; generations: number } | undefined,
    /** Whether the drawing is still, so that nothing moves under a finger. */
    private readonly isAtRest: () => boolean
  ) {
    this.drawn = linkedSignal<FamilyTree | undefined, Drawn | undefined>({
      source: () => (answer.hasValue() ? answer.value() : undefined),
      computation: (tree, before) => {
        const from = untracked(asked)
        if (tree === undefined || from === undefined) return before?.value
        return { tree, focusId: from.focusId, generations: from.generations }
      },
    })
    this.branches = store.familyTreeBranches(() => {
      const question = this.question()
      if (question === undefined) return undefined
      const { focusId, from, generations, to } = question
      return { focusId, from, generations, to }
    })
    effect(() => {
      const [question, failed] = [this.question(), this.branches.error()]
      const isThere = this.branches.hasValue() && this.branches.value() !== undefined
      untracked(() => {
        // A step that fails is not taken; the next move asks again.
        if (failed) this.question.set(undefined)
        else if (isThere && question && (question.isAsked || this.isAtRest())) this.take()
      })
    })
    effect(() => {
      this.key()
      untracked(() => {
        this.question.set(undefined)
        this.isFull.set(false)
        this.opened.set(null)
      })
    })
  }

  /** Nobody moves the drawing: what came is drawn, or the next branches are asked for. */
  rest({ open, near, isAsked }: TreeRest): void {
    this.growth.update((growth) => withSeen(growth, near.map(numberOf)))
    if (!isAsked && this.question() !== undefined) return this.take()
    const [tree, growth] = [this.tree(), this.growth()]
    const from = open.map(numberOf).slice(0, BRANCHES_PER_GROWTH)
    if (tree === undefined || from.length === 0) return this.isFull.set(false)
    const isFull =
      grownPlaces(tree, growth) >= MOST_GROWN_PLACES &&
      foldedGrowth(growth, tree, MOST_GROWN_PLACES - 1) === growth
    this.isFull.set(isFull)
    if (!isFull) this.ask({ from, generations: GENERATIONS_PER_GROWTH, to: null, isAsked })
  }

  /** The way to somebody whose place is not drawn yet. */
  openWayTo(place: string): void {
    this.ask({ from: [], generations: 1, to: place, isAsked: true })
  }

  /** As it was before anybody moved over it. */
  startAgain(): void {
    this.question.set(undefined)
    this.setGrowth(NO_GROWTH)
  }

  private ask(question: Omit<Question, 'focusId' | 'key'>): void {
    const drawn = this.drawn()
    if (drawn === undefined) return
    this.question.set({ ...question, focusId: drawn.focusId, key: this.key() })
  }

  private take(): void {
    const [question, drawn] = [this.question(), this.drawn()]
    const branches = this.branches.hasValue() ? this.branches.value() : undefined
    if (question === undefined || drawn === undefined || branches === undefined) return
    this.question.set(undefined)
    if (question.key !== this.key()) return
    const before = growthOver(this.growth(), drawn.tree)
    const growth = growthOver(withBranches(before, branches), drawn.tree)
    const tree = grownTree(drawn.tree, growth)
    if (question.isAsked) {
      this.opened.set(grownPlaces(tree, growth) - grownPlaces(this.tree()!, before))
    }
    this.setGrowth(foldedGrowth(growth, tree))
  }

  private setGrowth(growth: TreeGrowth): void {
    this.growth.set(growth)
    this.windows.keepGrowth(this.key(), growth)
  }
}

/** The number of a place, by the id of its mark: the note above somebody has theirs. */
const numberOf = (id: string) => id.replace('+', '')
