import { buildTreeGraph, treeStats } from '@monkiroots/shared'
import type { CycleWarning, TreeData, TreeGraph, TreeStats } from '@monkiroots/shared'
import { TreeOperationError } from '#domain/tree_operation_error'
import { cutCyclesOnce } from '#domain/tree_import/cycle_cutter'
import { MAX_CUT_ROUNDS, MAX_CYCLE_CUTS } from '#domain/tree_import/cycle_limit'
import type { DroppedFacts } from '#domain/tree_import/dropped_facts'
import { followedParentLinks } from '#domain/tree_import/followed_parent_links'
import { refuseTooManyGenerations } from '#domain/tree_import/generation_limit'
import type { ImportWarning } from '#domain/tree_import/import_warning'
import { personDetailReport } from '#domain/tree_import/person_detail_report'
import type { PersonDetailReport } from '#domain/tree_import/person_detail_report'
import { placeReport } from '#domain/tree_import/place_report'
import type { PlaceReport } from '#domain/tree_import/place_report'
import type { SkippedEntries, SkippedEntryKind } from '#domain/tree_import/skipped_entries'

export interface BuildImportOptions {
  treeName: string
  /** The person the tree is seen from, whatever the file says. */
  rootPersonId: string
  legendCutoffYear?: number
  /** What the parser left out. */
  skipped?: SkippedEntries
  /** Facts of kinds that are not stored. */
  droppedFacts?: DroppedFacts
}

export interface BuiltImport {
  /** Unredacted, without the links that closed a cycle. */
  tree: TreeData
  stats: TreeStats
  warnings: ImportWarning[]
  places: PlaceReport
  details: PersonDetailReport
}

/** Turns a parsed source into the tree to store. */
export function buildImport(source: TreeData, options: BuildImportOptions): BuiltImport {
  const { treeName, rootPersonId, legendCutoffYear, skipped = {}, droppedFacts = {} } = options
  if (!source.persons.some(({ id }) => id === rootPersonId)) {
    throw new TreeOperationError('E_ROOT_NOT_FOUND', 'The file does not have the root person')
  }
  refuseSharedIds(source)
  const { tree, cycleWarnings } = cutUntilAcyclic({ ...source, name: treeName, rootPersonId })
  const graph = buildTreeGraph(tree)
  refuseTooManyGenerations(graph)
  return {
    tree: graph.tree,
    stats: treeStats(graph, rootPersonId, legendCutoffYear),
    warnings: [...cycleWarnings, ...skippedWarnings(skipped), ...danglingWarnings(graph)],
    places: placeReport(graph.tree),
    details: personDetailReport(graph.tree.persons, droppedFacts),
  }
}

/**
 * The cut links leave the tree, so readers of the redacted copy, which has
 * fewer dates, cannot choose other ones. A cut can promote a second preferred
 * parent that closes another cycle: hence the rounds.
 */
function cutUntilAcyclic(source: TreeData): { tree: TreeData; cycleWarnings: CycleWarning[] } {
  let tree = source
  const cycleWarnings: CycleWarning[] = []
  for (let round = 0; ; round++) {
    const cuts = cutCyclesOnce(
      followedParentLinks(tree),
      tree,
      round < MAX_CUT_ROUNDS ? MAX_CYCLE_CUTS - cycleWarnings.length : 0
    )
    if (cuts.length === 0) return { tree, cycleWarnings }
    const cut = new Set(cuts.map(({ cutLink }) => cutLink))
    for (const warning of cuts) cycleWarnings.push(warning)
    tree = { ...tree, parentLinks: tree.parentLinks.filter((link) => !cut.has(link)) }
  }
}

function refuseSharedIds({ persons }: TreeData): void {
  if (new Set(persons.map(({ id }) => id)).size === persons.length) return
  throw new TreeOperationError('E_DUPLICATE_PERSON', 'Two persons of the file share one id')
}

function skippedWarnings(skipped: SkippedEntries): ImportWarning[] {
  return Object.entries(skipped).map(([entry, count]) => ({
    kind: 'skipped_entries',
    entry: entry as SkippedEntryKind,
    count,
  }))
}

function danglingWarnings({ tree, indexById, placesById, danglingParentLinks }: TreeGraph) {
  const couples = tree.couples.filter(
    ({ person1Id, person2Id }) => !indexById.has(person1Id) || !indexById.has(person2Id)
  )
  const isDangling = (event: { placeId: string | null } | null) =>
    event !== null && event.placeId !== null && !placesById.has(event.placeId)
  let places = 0
  for (const { birth, death } of tree.persons) {
    places += Number(isDangling(birth)) + Number(isDangling(death))
  }
  for (const { marriage } of tree.couples) places += Number(isDangling(marriage))

  const counts = [
    ['parent', danglingParentLinks.length],
    ['couple', couples.length],
    ['place', places],
  ] as const
  return counts
    .filter(([, count]) => count > 0)
    .map(([reference, count]): ImportWarning => ({
      kind: 'dangling_references',
      reference,
      count,
    }))
}
