import type { FeedFact, GrandparentBranch, LineRanking, TreeFact } from '@monkiroots/shared'
import type { FamilyTreeAsks, FamilyTreeBranchesAsks } from '../../domain/family_tree/family_tree'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import type { ParentsAsked } from '../../domain/visitor/parent_suggestions'
import type { TypedName } from '../../domain/visitor/typed_name'
import type {
  AlivePage,
  AncestorFan,
  AncestorLineView,
  BirthsPage,
  CardAncestor,
  CardFacts,
  CardFan,
  CardLine,
  CardNumbers,
  CardOrigins,
  CardSky,
  CardSurname,
  CardSurnames,
  CardTimeline,
  Completeness,
  FamilyTree,
  FamilyTreeBranches,
  GrandparentReach,
  Journey,
  JourneyFilter,
  JourneyPersonsPage,
  JourneyStep,
  KnownGeneration,
  LifeLine,
  LineEndList,
  LineEndsPage,
  LineEndsSummary,
  OriginsSummary,
  ParentsMayBe,
  PedigreeCollapse,
  PersonSheet,
  RelatedPerson,
  SkyChart,
  SkyPersonsPage,
  StarView,
  SurnameCarriersPage,
  SurnameCount,
  SurnameGeneration,
  SurnameLevel,
  SurnameOrder,
  SurnameRanking,
  SurnameThreadView,
  TimelineSummary,
  TreeSides,
  TreeSummary,
  TreeViewer,
  WhoMayBe,
} from './tree_view_models'

export interface LongestLinesView {
  /** The year the answer calls legend: persons from before it are legendary. */
  legendCutoffYear: number
  /** Longest first. */
  overall: AncestorLineView[]
  /** Empty when that grandparent is unknown or out of the ranking. */
  byGrandparent: Record<GrandparentBranch, AncestorLineView[]>
}

/** The present year: the worker has no clock of its own to answer with. */
interface TimelineAsks {
  untilYear: number
}

/** Every question the tree answers: what it needs besides the viewer, and what comes back. */
export interface TreeQuestions {
  summary: { asks: object; answer: TreeSummary }
  /** What the fact of the day picks from. */
  facts: { asks: object; answer: TreeFact[] }
  /** Those and the ones only a feed has room for. */
  feedFacts: { asks: object; answer: FeedFact[] }
  grandparentReach: { asks: object; answer: GrandparentReach[] }
  longestLines: { asks: { ranking: LineRanking; limit: number }; answer: LongestLinesView }
  person: { asks: { personId: string }; answer: PersonSheet }
  search: { asks: { text: string; limit: number }; answer: RelatedPerson[] }
  /** The closest family of the viewer, who comes first. */
  nearest: { asks: { limit: number }; answer: RelatedPerson[] }
  /** These persons, in this order, without the ones the tree does not have. */
  persons: { asks: { personIds: readonly string[] }; answer: RelatedPerson[] }
  /** The most common ones, or the ones spelled almost like a text. */
  surnames: { asks: { like: string | null; limit: number }; answer: SurnameCount[] }
  viewer: { asks: object; answer: TreeViewer }
  /**
   * The ids of the persons the tree says are alive, as the core read them from the
   * snapshot, and whether it tells anything more of them than their names. And who has a
   * father or a mother in the tree. The page asks, and never reads those columns itself:
   * what they hold depends on the format of the snapshot.
   */
  living: { asks: object; answer: { ids: string[]; told: boolean; withParents: string[] } }
  /**
   * The two sides of the family of the root, whoever looks at the tree: the first visit
   * asks on which of them a visitor is.
   */
  sides: { asks: object; answer: TreeSides }
  /**
   * "Is this you?": the living persons of the tree that a typed full name may be, a page
   * of them. `page` counts from 0.
   */
  whoMayBe: { asks: TypedName; answer: WhoMayBe }
  /**
   * "Are you a child of these two?", for somebody the tree does not have: the couples,
   * the parents alone and the grandparents that the surnames of a typed name point at,
   * among those who could have an adult child alive in `thisYear`, the likeliest first
   * and a page of them. `except` is never among them.
   */
  parentsMayBe: { asks: ParentsAsked; answer: ParentsMayBe }
  completeness: { asks: object; answer: Completeness }
  pedigreeCollapse: { asks: object; answer: PedigreeCollapse }
  /** Around the viewer, or around `centreId`; what each person is to the viewer in both cases. */
  ancestorFan: { asks: { generations: number; centreId?: string }; answer: AncestorFan }
  lineEnds: { asks: object; answer: LineEndsSummary }
  /** Some of the persons where a line stops, nearest first. `page` counts from 0. */
  lineEndsPage: {
    asks: { list: LineEndList; branch: GrandparentBranch | null; page: number }
    answer: LineEndsPage
  }
  /** How far the lives of the ancestors go and how many there were in each period. */
  timeline: { asks: TimelineAsks; answer: TimelineSummary }
  /** Some of those who were alive in a year, nearest first. `page` counts from 0. */
  aliveInYear: { asks: TimelineAsks & { year: number; page: number }; answer: AlivePage }
  /** The lives of the longest line through a grandparent. */
  lifeLine: { asks: TimelineAsks & { branch: GrandparentBranch }; answer: LifeLine | null }
  /** Where the ancestors were born, and the moves between countries, for every century at once. */
  origins: { asks: object; answer: OriginsSummary }
  /** Some of those born in a country, nearest first. `page` counts from 0. */
  bornInCountry: {
    /** `century` is `null` for all of them. */
    asks: { countryCode: string; century: number | null; page: number }
    answer: BirthsPage
  }
  /** The surnames of one generation in the traditional order: "my eight surnames". */
  surnameOrder: { asks: { level: SurnameLevel }; answer: SurnameOrder }
  /** How far back the viewer's surname and those of the grandparents go, the longest first. */
  surnameThreads: { asks: object; answer: SurnameThreadView[] }
  /** Some of the surnames of the ancestors, or of those with a text. `page` counts from 0. */
  surnameRanking: { asks: { text: string | null; page: number }; answer: SurnameRanking }
  /** Some of those who carry a surname, nearest first; `null` when no ancestor does. */
  surnameCarriers: { asks: { key: string; page: number }; answer: SurnameCarriersPage | null }
  surnameGenerations: { asks: object; answer: SurnameGeneration[] }
  /** Every known ancestor on one chart, without a name in it. */
  sky: { asks: object; answer: SkyChart }
  /** Who one of its stars is, by its place in the chart; `null` when there is no such star. */
  skyStar: { asks: { star: number }; answer: StarView | null }
  /**
   * Some of the persons of a constellation, from a generation on and nearest first; 0 has the
   * viewer, the parents and the grandparents. `page` counts from 0.
   */
  skyPersons: {
    asks: { constellation: number; generation: number; page: number }
    answer: SkyPersonsPage
  }
  /**
   * The ancestors above somebody, drawn as a tree, with their partners and children. `open`
   * has the places whose parents are drawn too, however far they are.
   */
  familyTree: { asks: FamilyTreeAsks; answer: FamilyTree }
  /** What opens on top of that drawing while somebody moves over it. */
  familyTreeBranches: { asks: FamilyTreeBranchesAsks; answer: FamilyTreeBranches }
  /**
   * What a card that leaves the app may say, as if the living were absent: a card is
   * made from these answers only, never from the ones a page shows.
   */
  cardFacts: { asks: object; answer: CardFacts }
  /** `null` without a longest line through that grandparent that a card may tell. */
  cardLine: { asks: { branch: GrandparentBranch; ranking: LineRanking }; answer: CardLine | null }
  cardNumbers: { asks: object; answer: CardNumbers | null }
  cardOrigins: { asks: object; answer: CardOrigins[] }
  /** The next ones are `null`, or empty, when a card has nothing to say. */
  cardFan: { asks: object; answer: CardFan | null }
  cardSky: { asks: object; answer: CardSky | null }
  cardGenerations: { asks: object; answer: KnownGeneration[] }
  cardTimeline: { asks: TimelineAsks & { year: number }; answer: CardTimeline | null }
  /** `level` is one of `CARD_SURNAME_LEVELS`. */
  cardSurnames: { asks: { level: SurnameLevel }; answer: CardSurnames | null }
  cardSurname: { asks: { key: string }; answer: CardSurname | null }
  cardAncestor: { asks: { personId: string }; answer: CardAncestor | null }
  /** Every generation back from the viewer: how many, when, where, and what is new in each. */
  journey: { asks: JourneyFilter; answer: Journey }
  /** What the map of one of its steps draws, by its generation. */
  journeyStep: { asks: JourneyFilter & { generation: number }; answer: JourneyStep }
  /** Some of the persons of a step who were born in a country. `page` counts from 0. */
  journeyPersons: {
    asks: JourneyFilter & { generation: number; countryCode: string; page: number }
    answer: JourneyPersonsPage
  }
}

export type TreeQueryKind = keyof TreeQuestions

/** Written as a record so that a missing or an extra kind does not compile. */
const KINDS = {
  summary: true,
  facts: true,
  feedFacts: true,
  grandparentReach: true,
  longestLines: true,
  person: true,
  search: true,
  nearest: true,
  persons: true,
  surnames: true,
  viewer: true,
  living: true,
  sides: true,
  whoMayBe: true,
  parentsMayBe: true,
  completeness: true,
  pedigreeCollapse: true,
  ancestorFan: true,
  lineEnds: true,
  lineEndsPage: true,
  timeline: true,
  aliveInYear: true,
  lifeLine: true,
  origins: true,
  bornInCountry: true,
  surnameOrder: true,
  surnameThreads: true,
  surnameRanking: true,
  surnameCarriers: true,
  surnameGenerations: true,
  sky: true,
  skyStar: true,
  skyPersons: true,
  familyTree: true,
  familyTreeBranches: true,
  cardFacts: true,
  cardLine: true,
  cardNumbers: true,
  cardOrigins: true,
  cardFan: true,
  cardSky: true,
  cardGenerations: true,
  cardTimeline: true,
  cardSurnames: true,
  cardSurname: true,
  cardAncestor: true,
  journey: true,
  journeyStep: true,
  journeyPersons: true,
} satisfies Record<TreeQueryKind, true>

const KNOWN_KINDS: ReadonlySet<unknown> = new Set(Object.keys(KINDS))

export function isTreeQueryKind(value: unknown): value is TreeQueryKind {
  return KNOWN_KINDS.has(value)
}

export type TreeQueryInput<K extends TreeQueryKind> = TreeQuestions[K]['asks']

export type TreeAnswer<K extends TreeQueryKind> = TreeQuestions[K]['answer']

export type TreeQuery<K extends TreeQueryKind = TreeQueryKind> = {
  [Kind in K]: {
    kind: Kind
    viewerId: string
    /**
     * The viewer is not in the tree: they are a descendant of this person, and `viewerId`
     * is the id of the device-only viewer. The worker adds them for the answer and keeps
     * the tree as it was served.
     */
    viewerDescends?: DescendantViewer
    /** The tree's own; the default of the genealogy core without it. */
    legendCutoffYear?: number
  } & TreeQueryInput<Kind>
}[K]
