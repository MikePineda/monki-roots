import { personIndex } from '../genealogy/tree_graph.ts'
import type { Couple, ParentLineage, ParentLink, TreeGraph } from '../genealogy/tree_graph.ts'

/** A parent or a child of somebody, and how they are linked. */
export interface FamilyTie {
  row: number
  lineage: ParentLineage
  /** Ancestry follows this link; the others are alternates. */
  preferred: boolean
}

/** The links and couples of each person with their details, which `TreeGraph` leaves in lists. */
export class FamilyRecords {
  readonly #graph: TreeGraph
  readonly #linksByChild = new Map<string, ParentLink[]>()
  readonly #linksByParent = new Map<string, ParentLink[]>()
  readonly #couplesOf = new Map<string, Couple[]>()

  constructor(graph: TreeGraph) {
    this.#graph = graph
    for (const link of graph.tree.parentLinks) {
      if (!graph.indexById.has(link.childId) || !graph.indexById.has(link.parentId)) continue
      append(this.#linksByChild, link.childId, link)
      append(this.#linksByParent, link.parentId, link)
    }
    for (const couple of graph.tree.couples) {
      const { person1Id, person2Id } = couple
      if (person1Id === person2Id) continue
      if (!graph.indexById.has(person1Id) || !graph.indexById.has(person2Id)) continue
      append(this.#couplesOf, person1Id, couple)
      append(this.#couplesOf, person2Id, couple)
    }
  }

  /** Preferred ones first, father before mother. */
  parentsOf(personId: string): FamilyTie[] {
    const father = this.#graph.fatherOf[personIndex(this.#graph, personId)]
    const place = ({ row, preferred }: FamilyTie) => (!preferred ? 2 : row === father ? 0 : 1)
    return this.#ties(this.#linksByChild.get(personId), ({ parentId }) => parentId).sort(
      (a, b) => place(a) - place(b)
    )
  }

  childrenOf(personId: string): FamilyTie[] {
    return this.#ties(this.#linksByParent.get(personId), ({ childId }) => childId)
  }

  /** One couple per partner, the one with a marriage when there are several. */
  partnersOf(personId: string): { row: number; couple: Couple }[] {
    const byPartner = new Map<string, Couple>()
    for (const couple of this.#couplesOf.get(personId) ?? []) {
      const partnerId = couple.person1Id === personId ? couple.person2Id : couple.person1Id
      if (!byPartner.get(partnerId)?.marriage) byPartner.set(partnerId, couple)
    }
    return Array.from(byPartner, ([id, couple]) => ({ row: personIndex(this.#graph, id), couple }))
  }

  /** Links cut because they closed a cycle are left out: they cannot be true. */
  #ties(links: readonly ParentLink[] = [], other: (link: ParentLink) => string): FamilyTie[] {
    const byRow = new Map<number, FamilyTie>()
    for (const link of links) {
      const preferred = this.#isFollowed(link)
      const alternates = this.#graph.alternateParentLinks.get(link.childId)
      if (!preferred && !alternates?.includes(link)) continue
      const row = personIndex(this.#graph, other(link))
      if (byRow.get(row)?.preferred) continue
      byRow.set(row, { row, lineage: link.lineage, preferred })
    }
    return [...byRow.values()]
  }

  #isFollowed(link: ParentLink): boolean {
    if (!link.preferred) return false
    const child = personIndex(this.#graph, link.childId)
    const parent = personIndex(this.#graph, link.parentId)
    return this.#graph.fatherOf[child] === parent || this.#graph.motherOf[child] === parent
  }
}

function append<T>(groups: Map<string, T[]>, key: string, value: T): void {
  const group = groups.get(key)
  if (group) group.push(value)
  else groups.set(key, [value])
}
