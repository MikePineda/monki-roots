import type { ParentLineage, ParentLink } from '@monkiroots/shared'
import { countSkipped } from '#domain/tree_import/skipped_entries'
import type { SkippedEntries } from '#domain/tree_import/skipped_entries'
import {
  asList,
  asRecord,
  asReference,
  asText,
  isGedcomxType,
} from '#domain/tree_import/untrusted_value'

const PARENTS = [
  { key: 'parent1', facts: ['parent1Facts', 'fatherFacts'], role: 'father' },
  { key: 'parent2', facts: ['parent2Facts', 'motherFacts'], role: 'mother' },
] as const

const LINEAGES: readonly [string, ParentLineage][] = [
  ['BiologicalParent', 'biological'],
  ['AdoptiveParent', 'adoptive'],
  ['StepParent', 'step'],
]

/**
 * Joins the preferred parents with every known set of parents. The second list
 * repeats the first one: there it adds the lineage, and the rest are alternates.
 * A child without preferred parents, such as a sibling, takes the set with the
 * lowest id of the second list: nobody chose, but the child must hang from them.
 */
export function readParentLinks(
  preferredParents: readonly unknown[],
  everyParents: readonly unknown[],
  skipped: SkippedEntries
): ParentLink[] {
  const links = new Map<string, ParentLink>()
  const withFather = new Set<string>()
  const withMother = new Set<string>()

  const read = (entry: unknown, isPreferredList: boolean) => {
    const record = asRecord(entry)
    const childId = asReference(record?.child)
    const isPreferred =
      isPreferredList || (childId !== null && !withFather.has(childId) && !withMother.has(childId))
    let found = 0
    for (const { key, facts, role } of PARENTS) {
      const parentId = asReference(record?.[key])
      if (record === null || childId === null || parentId === null) continue
      found++
      const lineage = readLineage(facts.flatMap((name) => asList(record[name])))
      const linkKey = JSON.stringify([childId, parentId, role])
      const known = links.get(linkKey)
      if (known !== undefined) {
        if (known.lineage === 'unknown') known.lineage = lineage
        continue
      }
      // A child has one preferred father and one preferred mother.
      const taken = role === 'father' ? withFather : withMother
      const preferred = isPreferred && !taken.has(childId)
      if (preferred) taken.add(childId)
      links.set(linkKey, { childId, parentId, role, lineage, preferred })
    }
    if (found === 0) countSkipped(skipped, 'parents')
  }

  for (const entry of preferredParents) read(entry, true)
  for (const entry of inIdOrder(everyParents)) read(entry, false)
  return [...links.values()]
}

/** Those without an id go last, in the order of the file. */
function inIdOrder(entries: readonly unknown[]): unknown[] {
  return entries
    .map((entry) => ({ entry, id: asText(asRecord(entry)?.id) }))
    .sort((a, b) => {
      if (a.id === null || b.id === null) return Number(a.id === null) - Number(b.id === null)
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    })
    .map(({ entry }) => entry)
}

function readLineage(facts: readonly unknown[]): ParentLineage {
  for (const fact of facts) {
    const type = asRecord(fact)?.type
    const lineage = LINEAGES.find(([name]) => isGedcomxType(type, name))
    if (lineage !== undefined) return lineage[1]
  }
  return 'unknown'
}
