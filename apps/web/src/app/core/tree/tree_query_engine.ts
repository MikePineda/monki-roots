import {
  COMPACT_SNAPSHOT_VERSION,
  completeness,
  DEFAULT_LEGEND_CUTOFF_YEAR,
  decodeSnapshot,
  feedFacts,
  longestLines,
  NO_PERSON,
  pedigreeCollapse,
  personIndex,
  treeFacts,
  type AncestorLine,
  type TreeSnapshot,
  type TreeData,
  type TreeGraph,
  UnknownPersonError,
} from '@monkiroots/shared'
import { ViewerJourney } from '../../domain/journey/viewer_journey'
import { AncestorHomes } from '../../domain/family_tree/ancestor_homes'
import { familyTree, familyTreeBranches } from '../../domain/family_tree/family_tree'
import { generationsAbove } from '../../domain/family_tree/generations_above'
import { LineEndLists } from '../../domain/line_ends/line_end_lists'
import { ViewerOrigins } from '../../domain/origins/viewer_origins'
import { treeForCards, ViewerCards } from '../../domain/sharing/viewer_cards'
import { ViewerSky } from '../../domain/sky/viewer_sky'
import { surnameCarriersPage } from '../../domain/surnames/surname_carriers_page'
import { surnameGenerations } from '../../domain/surnames/surname_generations'
import { surnameOrder } from '../../domain/surnames/surname_order'
import { surnameRanking } from '../../domain/surnames/surname_ranking'
import { surnameThreads } from '../../domain/surnames/surname_threads'
import { TimelineLives } from '../../domain/timeline/timeline_lives'
import { ancestorFan } from '../../domain/tree/ancestor_fan'
import { ancestorLineView } from '../../domain/tree/ancestor_line_view'
import {
  annotateTree,
  withLegendCutoff,
  type AnnotatedTree,
} from '../../domain/tree/annotated_tree'
import { treeSeenByDescendant } from '../../domain/tree/descendant_tree'
import { isSameDescendant, type DescendantViewer } from '../../domain/tree/descendant_viewer'
import { deviceOnlyKind } from '../../domain/tree/device_only_person'
import { FamilyRecords } from '../../domain/tree/family_records'
import { grandparentReach } from '../../domain/tree/grandparent_reach'
import { buildNameIndex, searchNames, type NameIndex } from '../../domain/tree/name_search'
import { nearestPersons } from '../../domain/tree/nearest_persons'
import { personSheet } from '../../domain/tree/person_sheet'
import { relatedPerson, type RelatedPerson } from '../../domain/tree/related_person'
import {
  buildSurnameIndex,
  commonSurnames,
  similarSurnames,
  type SurnameIndex,
} from '../../domain/tree/surname_index'
import { treeSummary, type SnapshotFacts } from '../../domain/tree/tree_summary'
import { treeViewer } from '../../domain/tree/tree_viewer'
import { whoMayBe } from '../../domain/visitor/name_candidates'
import { parentsMayBe } from '../../domain/visitor/parent_suggestions'
import { treeSides } from '../../domain/visitor/tree_sides'
import { VisitorFamily } from '../../domain/visitor/visitor_family'
import { ViewerPerspective } from '../../domain/tree/viewer_perspective'
import { tellsOfTheLiving } from '../../domain/tree/living_told'
import { TreeEngineError } from './tree_engine_error'
import type { LongestLinesView, TreeAnswer, TreeQuery, TreeQueryKind } from './tree_queries'

/**
 * Answers every question about one snapshot. It knows nothing of threads: the
 * worker and the main-thread fallback both run it.
 */
export class TreeQueryEngine {
  readonly #facts: SnapshotFacts
  readonly #data: TreeData
  /** The tree as it was served, judged by the cutoff of the last question. */
  #served: AnnotatedTree
  /**
   * The tree that the question in hand is about: the served one, or the same with a viewer
   * it does not have and their way to it. Those persons live here and nowhere else.
   */
  #tree: AnnotatedTree
  #seen: SeenByDescendant | null = null
  /** The same tree without anything about the living, made for the first card. */
  #treeForCards: AnnotatedTree | null = null
  #cardsSeen: SeenByDescendant | null = null
  /** Of the served tree: nobody of the device has a name to look for. */
  readonly #names: NameIndex
  #family: { graph: TreeGraph; records: FamilyRecords } | null = null
  #surnames: SurnameIndex | null = null
  #viewer: { graph: TreeGraph; perspective: ViewerPerspective } | null = null
  #lineEnds: LineEndLists | null = null
  #timeline: TimelineLives | null = null
  #origins: ViewerOrigins | null = null
  #sky: ViewerSky | null = null
  /** Of everybody in the last tree that was asked about. */
  #generationsAbove: { graph: TreeGraph; above: Int32Array } | null = null
  /** Of the last focus: it answers for one drawing at a time, step after step. */
  #homes: { graph: TreeGraph; homes: AncestorHomes } | null = null
  #cards: ViewerCards | null = null
  #journey: ViewerJourney | null = null
  /** Of the served tree and its root: what a first visit asks is the same for every viewer. */
  #visitors: VisitorFamily | null = null

  /** Throws the errors of `readSnapshot`, and `UnknownPersonError` for a tree without its root. */
  constructor(snapshot: TreeSnapshot) {
    const { v, treeName, rootPersonId, generatedAt } = snapshot
    this.#data = readSnapshot(snapshot)
    this.#served = this.#tree = annotateTree(this.#data)
    this.#facts = { v, treeName, rootPersonId, generatedAt }
    personIndex(this.#tree.graph, rootPersonId)
    this.#names = buildNameIndex(this.#tree.graph.persons)
  }

  /** Throws `UnknownPersonError`, and `TreeEngineError` for a kind it does not know. */
  answer<K extends TreeQueryKind>(query: TreeQuery<K>): TreeAnswer<K> {
    return this.#answer(query as TreeQuery) as TreeAnswer<K>
  }

  /** A `switch`, never a lookup by name: `kind` comes from a message. */
  #answer(query: TreeQuery): TreeAnswer<TreeQueryKind> {
    const { viewerId, viewerDescends, legendCutoffYear = DEFAULT_LEGEND_CUTOFF_YEAR } = query
    // Kept until a question comes with another one: it is the same for a whole tree.
    this.#served = withLegendCutoff(this.#served, legendCutoffYear)
    this.#tree = this.#seenBy(viewerDescends)
    const { graph } = this.#tree
    switch (query.kind) {
      case 'summary':
        return treeSummary(this.#tree, this.#facts, viewerId)
      case 'facts':
        return treeFacts(graph, viewerId)
      case 'feedFacts':
        return feedFacts(graph, viewerId)
      case 'grandparentReach':
        return grandparentReach(graph, viewerId)
      case 'longestLines':
        return this.#longestLines(viewerId, query.ranking, query.limit)
      case 'person':
        // Nobody of the device has a page: an address with such an id names nobody.
        return personSheet(
          ...[this.#tree, this.#familyOf(graph), this.#from(viewerId)],
          inTheTree(query.personId)
        )
      case 'search':
        return this.#search(viewerId, query.text, query.limit)
      case 'nearest':
        return this.#related(viewerId, this.#nearest(viewerId, query.limit))
      case 'persons':
        return this.#related(
          viewerId,
          query.personIds.flatMap((id) =>
            deviceOnlyKind(id) === null ? (graph.indexById.get(id) ?? []) : []
          )
        )
      case 'surnames':
        this.#surnames ??= buildSurnameIndex(this.#served.graph.persons)
        return query.like === null
          ? commonSurnames(this.#surnames, query.limit)
          : similarSurnames(this.#surnames, query.like, query.limit)
      case 'living': {
        // Of the tree as it is served: nobody of the device is a person of it.
        const { persons, fatherOf, motherOf } = this.#served.graph
        return {
          ids: persons.flatMap(({ id, living }) => (living ? [id] : [])),
          told: tellsOfTheLiving(this.#data),
          withParents: persons.flatMap(({ id }, row) =>
            fatherOf[row] !== NO_PERSON || motherOf[row] !== NO_PERSON ? [id] : []
          ),
        }
      }
      case 'sides':
        // Of the root, and of the tree as it is served: a viewer changes neither.
        return treeSides(this.#served.graph, this.#facts.rootPersonId)
      case 'whoMayBe':
        return whoMayBe(this.#visitorsOf(), query)
      case 'parentsMayBe':
        return parentsMayBe(this.#visitorsOf(), query)
      case 'viewer':
        return treeViewer(graph, viewerId, this.#facts.rootPersonId, viewerDescends?.personId)
      case 'completeness':
        return completeness(graph, viewerId)
      case 'pedigreeCollapse':
        return pedigreeCollapse(graph, viewerId)
      case 'ancestorFan':
        return ancestorFan(
          this.#tree,
          this.#from(viewerId),
          notInBetween(query.centreId ?? viewerId),
          query.generations
        )
      case 'lineEnds':
        return this.#lineEndsOf(viewerId).summary()
      case 'lineEndsPage':
        return this.#lineEndsOf(viewerId).page(query.list, query.branch, query.page)
      case 'timeline':
        return this.#timelineOf(viewerId, query.untilYear).summary()
      case 'aliveInYear':
        return this.#timelineOf(viewerId, query.untilYear).aliveIn(query.year, query.page)
      case 'lifeLine':
        return this.#timelineOf(viewerId, query.untilYear).line(query.branch)
      case 'origins':
        return this.#originsOf(viewerId).summary()
      case 'bornInCountry':
        return this.#originsOf(viewerId).bornIn(query.countryCode, query.century, query.page)
      case 'surnameOrder':
        return surnameOrder(this.#tree, viewerId, query.level)
      case 'surnameThreads':
        return surnameThreads(this.#tree, viewerId)
      case 'surnameRanking':
        return surnameRanking(this.#tree, viewerId, query.text, query.page)
      case 'surnameCarriers':
        return surnameCarriersPage(this.#tree, viewerId, query.key, query.page)
      case 'surnameGenerations':
        return surnameGenerations(graph, viewerId)
      case 'sky':
        return this.#skyOf(viewerId).chart()
      case 'skyStar':
        return this.#skyOf(viewerId).star(query.star)
      case 'skyPersons':
        return this.#skyOf(viewerId).persons(query)
      case 'familyTree':
        return familyTree(...this.#familyTreeOf(viewerId, query.focusId), query)
      case 'familyTreeBranches':
        return familyTreeBranches(...this.#familyTreeOf(viewerId, query.focusId), query)
      case 'cardFacts':
        return this.#cardsOf(viewerId).facts()
      case 'cardLine':
        return this.#cardsOf(viewerId).line(query)
      case 'cardNumbers':
        return this.#cardsOf(viewerId).numbers()
      case 'cardOrigins':
        return this.#cardsOf(viewerId).origins()
      case 'cardFan':
        return this.#cardsOf(viewerId).fan()
      case 'cardSky':
        return this.#cardsOf(viewerId).sky()
      case 'cardGenerations':
        return this.#cardsOf(viewerId).generations()
      case 'cardTimeline':
        return this.#cardsOf(viewerId).timeline(query)
      case 'cardSurnames':
        return this.#cardsOf(viewerId).surnames(query.level)
      case 'cardSurname':
        return this.#cardsOf(viewerId).surname(query.key)
      case 'cardAncestor':
        return this.#cardsOf(viewerId).ancestor(inTheTree(query.personId))
      case 'journey':
        return this.#journeyOf(viewerId).journey(query)
      case 'journeyStep':
        return this.#journeyOf(viewerId).step(query, query.generation)
      case 'journeyPersons':
        return this.#journeyOf(viewerId).persons(query, query)
      default:
        // Does not compile when a kind has no case above.
        query satisfies never
        throw new TreeEngineError('E_UNKNOWN_QUERY')
    }
  }

  #search(viewerId: string, text: string, limit: number): RelatedPerson[] {
    const { distances } = this.#from(viewerId)
    return this.#related(viewerId, searchNames(this.#names, distances, text, limit))
  }

  /** The closest persons of the tree: nobody of the device, whom nobody can choose or open. */
  #nearest(viewerId: string, limit: number): number[] {
    const served = this.#served.graph.persons.length
    const added = this.#tree.graph.persons.length - served
    return nearestPersons(this.#from(viewerId).distances, limit + added)
      .filter((row) => row < served)
      .slice(0, limit)
  }

  #related(viewerId: string, rows: readonly number[]): RelatedPerson[] {
    return rows.map((row) => relatedPerson(this.#tree, this.#from(viewerId), row))
  }

  #longestLines(
    viewerId: string,
    ranking: TreeQuery<'longestLines'>['ranking'],
    limit: number
  ): LongestLinesView {
    const lines = longestLines(this.#tree.graph, viewerId, {
      ranking,
      limit,
      cutoffYear: this.#tree.legendCutoffYear,
    })
    const views = (list: AncestorLine[]) => list.map((line) => ancestorLineView(this.#tree, line))
    const { fathersFather, fathersMother, mothersFather, mothersMother } = lines.byGrandparent
    return {
      legendCutoffYear: this.#tree.legendCutoffYear,
      overall: views(lines.overall),
      byGrandparent: {
        fathersFather: views(fathersFather),
        fathersMother: views(fathersMother),
        mothersFather: views(mothersFather),
        mothersMother: views(mothersMother),
      },
    }
  }

  /**
   * The names of the living and whoever could be the parent of somebody alive, read once:
   * a visitor types a name letter by letter. Never anybody of a device, who is in no
   * served tree; another cutoff is another tree.
   */
  #visitorsOf(): VisitorFamily {
    if (this.#visitors?.tree !== this.#served) {
      this.#visitors = new VisitorFamily(this.#served, this.#facts.rootPersonId)
    }
    return this.#visitors
  }

  /** Kept like the viewer: a list is read page by page. Another cutoff is another tree. */
  #lineEndsOf(viewerId: string): LineEndLists {
    if (this.#lineEnds?.viewerId !== viewerId || this.#lineEnds.tree !== this.#tree) {
      this.#lineEnds = new LineEndLists(this.#tree, viewerId)
    }
    return this.#lineEnds
  }

  /** Kept like the line ends: the reader slides over the years. */
  #timelineOf(viewerId: string, untilYear: number): TimelineLives {
    const kept = this.#timeline
    if (kept?.viewerId === viewerId && kept.untilYear === untilYear && kept.tree === this.#tree) {
      return kept
    }
    this.#timeline = new TimelineLives(this.#tree, viewerId, untilYear)
    return this.#timeline
  }

  /** Kept like the line ends: every century is counted once. */
  #originsOf(viewerId: string): ViewerOrigins {
    if (this.#origins?.viewerId !== viewerId || this.#origins.tree !== this.#tree) {
      this.#origins = new ViewerOrigins(this.#tree, viewerId)
    }
    return this.#origins
  }

  /** Kept like the line ends: stars are asked for one by one. */
  #skyOf(viewerId: string): ViewerSky {
    if (this.#sky?.viewerId !== viewerId || this.#sky.tree !== this.#tree) {
      this.#sky = new ViewerSky(this.#tree, viewerId)
    }
    return this.#sky
  }

  /** Kept like the viewer, with the cutoff of the tree on screen. */
  #cardsOf(viewerId: string): ViewerCards {
    this.#treeForCards = withLegendCutoff(
      this.#treeForCards ?? treeForCards(this.#data),
      this.#tree.legendCutoffYear
    )
    const placed = this.#seen?.tree === this.#tree ? this.#seen.viewer : undefined
    this.#cardsSeen = seenByDescendant(this.#treeForCards, placed, this.#cardsSeen)
    const tree = this.#cardsSeen?.tree ?? this.#treeForCards
    if (this.#cards?.viewerId !== viewerId || this.#cards.tree !== tree) {
      this.#cards = new ViewerCards(tree, viewerId)
    }
    return this.#cards
  }

  /** Kept like the line ends: a step only reads the table. */
  #journeyOf(viewerId: string): ViewerJourney {
    if (this.#journey?.viewerId !== viewerId || this.#journey.tree !== this.#tree) {
      this.#journey = new ViewerJourney(this.#tree, viewerId)
    }
    return this.#journey
  }

  /** The last viewer is kept: screens ask many things from the same one. */
  #from(viewerId: string): ViewerPerspective {
    const { graph } = this.#tree
    if (this.#viewer?.perspective.viewerId !== viewerId || this.#viewer.graph !== graph) {
      this.#viewer = { graph, perspective: new ViewerPerspective(graph, viewerId) }
    }
    return this.#viewer.perspective
  }

  /**
   * The served tree, or the one a viewer it does not have sees. The last one is kept, so
   * changing such a viewer copies a few arrays and reads nothing of the tree again.
   */
  #seenBy(viewer: DescendantViewer | undefined): AnnotatedTree {
    this.#seen = seenByDescendant(this.#served, viewer, this.#seen)
    return this.#seen?.tree ?? this.#served
  }

  #familyOf(graph: TreeGraph): FamilyRecords {
    if (this.#family?.graph !== graph) this.#family = { graph, records: new FamilyRecords(graph) }
    return this.#family.records
  }

  /** What every question about the family tree around somebody needs. */
  #familyTreeOf(viewerId: string, focusId: string) {
    const { graph } = this.#tree
    const [viewer, focus] = [this.#from(viewerId), personIndex(graph, notInBetween(focusId))]
    if (this.#generationsAbove?.graph !== graph) {
      this.#generationsAbove = { graph, above: generationsAbove(graph) }
    }
    if (this.#homes?.homes.focus !== focus || this.#homes.graph !== graph) {
      this.#homes = { graph, homes: new AncestorHomes(graph, focus) }
    }
    return [this.#tree, viewer, this.#generationsAbove.above, this.#homes.homes] as const
  }
}

/** A tree with a viewer it does not have, and what it was made from. */
interface SeenByDescendant {
  from: AnnotatedTree
  viewer: DescendantViewer
  tree: AnnotatedTree
}

/** `kept` when it is the answer already; `null` for a viewer who is in the tree. */
function seenByDescendant(
  from: AnnotatedTree,
  viewer: DescendantViewer | undefined,
  kept: SeenByDescendant | null
): SeenByDescendant | null {
  if (viewer === undefined) return null
  if (kept?.from === from && isSameDescendant(kept.viewer, viewer)) return kept
  return { from, viewer, tree: treeSeenByDescendant(from, viewer) }
}

/** The id of somebody with a page of their own. Throws `UnknownPersonError` for anybody of the device. */
function inTheTree(personId: string): string {
  if (deviceOnlyKind(personId) !== null) throw new UnknownPersonError()
  return personId
}

/**
 * Whoever a drawing may be made around: anybody of the tree and the viewer, never a
 * relative nobody recorded. Throws `UnknownPersonError`.
 */
function notInBetween(personId: string): string {
  if (deviceOnlyKind(personId) === 'between') throw new UnknownPersonError()
  return personId
}

/**
 * The core has one error for a snapshot it cannot read. Only a version from the
 * future asks for a newer app: the rest is damaged, and no app would read it.
 */
function readSnapshot(snapshot: TreeSnapshot): TreeData {
  try {
    return decodeSnapshot(snapshot)
  } catch (error) {
    const version: unknown = snapshot.v
    const isNewer = typeof version === 'number' && version > COMPACT_SNAPSHOT_VERSION
    throw isNewer ? error : new TreeEngineError('E_DAMAGED_SNAPSHOT')
  }
}
