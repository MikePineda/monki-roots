/**
 * What the tree layer hands to a screen: plain values, safe to post between
 * threads. They are declared next to the pure rules that build them, because
 * `domain` may not import `core`. `pathCount` and the counts of
 * `Completeness` and `PedigreeCollapse` are `bigint`: never stringify them.
 */
export type { Completeness, PedigreeCollapse } from '@monkiroots/shared'
export type { AncestorFan, FanPerson } from '../../domain/tree/ancestor_fan'
export type {
  FamilyTree,
  FamilyTreeBranches,
  FamilyTreePerson,
} from '../../domain/family_tree/family_tree'
export type {
  LineEndBranch,
  LineEndList,
  LineEndsPage,
  LineEndsSummary,
  LineEndView,
} from '../../domain/line_ends/line_end_lists'
export type {
  AlivePage,
  AliveView,
  BranchCounts,
  LifeLine,
  LifeLinePerson,
  LifeYears,
  TimelinePeriod,
  TimelineSummary,
} from '../../domain/timeline/timeline_lives'
export type { OriginsPeriod, OriginsSummary } from '../../domain/origins/origin_counts'
export type { BirthsPage, BirthView } from '../../domain/origins/viewer_origins'
export type { KnownGeneration } from '../../domain/line_ends/known_generations'
export type { AncestorLineView } from '../../domain/tree/ancestor_line_view'
export type { LinePersonView } from '../../domain/tree/line_person_view'
export type { CardAncestor } from '../../domain/sharing/card_ancestor'
export type { CardFacts } from '../../domain/sharing/card_facts'
export type { CardFan } from '../../domain/sharing/card_fan'
export type { CardLine } from '../../domain/sharing/card_line'
export type { CardNumbers } from '../../domain/sharing/card_numbers'
export type { CardOrigins } from '../../domain/sharing/viewer_cards'
export type { CardSky } from '../../domain/sharing/card_sky'
export type { CardSurname } from '../../domain/sharing/card_surname'
export type { CardSurnames } from '../../domain/sharing/card_surnames'
export type { CardTimeline } from '../../domain/sharing/card_timeline'
export type { GrandparentReach } from '../../domain/tree/grandparent_reach'
export type { LifeEventView } from '../../domain/tree/life_event_view'
export type { PersonBrief } from '../../domain/tree/person_brief'
export type { PersonRef } from '../../domain/tree/person_ref'
export type {
  PartnerView,
  PersonSheet,
  RelativeView,
  SiblingView,
} from '../../domain/tree/person_sheet'
export type { KinshipView } from '../../domain/tree/kinship_view'
export type { RelatedPerson } from '../../domain/tree/related_person'
export type { SkyChart, SkyPersonsPage, StarView } from '../../domain/sky/viewer_sky'
export type { SurnameCount } from '../../domain/tree/surname_index'
export type { SurnameCarriersPage } from '../../domain/surnames/surname_carriers_page'
export type { SurnameGeneration } from '../../domain/surnames/surname_generations'
export type { SurnameLevel, SurnameOrder } from '../../domain/surnames/surname_order'
export type { SurnameRanking } from '../../domain/surnames/surname_ranking'
export type { SurnameThreadView } from '../../domain/surnames/surname_threads'
export type { TreeViewer } from '../../domain/tree/tree_viewer'
export type { TreeSummary } from '../../domain/tree/tree_summary'
export type { NameCandidate, WhoMayBe } from '../../domain/visitor/name_candidates'
export type { ParentSuggestion, ParentsMayBe } from '../../domain/visitor/parent_suggestions'
export type { SideTitle, TreeSide, TreeSides } from '../../domain/visitor/tree_sides'
export type { JourneyFilter } from '../../domain/journey/journey_filter'
export type { JourneyStep } from '../../domain/journey/journey_step'
export type { Journey, JourneyPersonsPage } from '../../domain/journey/viewer_journey'
