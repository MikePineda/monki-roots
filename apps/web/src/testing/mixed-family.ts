import type { TreeData } from '@monkiroots/shared'
import { SeededRandom, syntheticTree } from '@monkiroots/shared/testing'

/** A made-up family where anybody may be living, also above somebody who died. */
export function mixedFamily(seed: number): TreeData {
  const random = new SeededRandom(seed)
  const tree = syntheticTree({
    ...{ seed, personCount: 90, depth: 7, livingGenerations: 1, undatedRate: 0.3 },
    ...{ siblingRate: 0.3, collapseRate: 0.05 },
    // Many surnames, so that their ranking has more than one page.
    twoSurnames: true,
  })
  for (const person of tree.persons) if (random.next() < 0.35) person.living = true
  return tree
}

/** The root, the parents and the grandparents. */
export function firstGenerations({ rootPersonId, parentLinks }: TreeData): string[] {
  const parentsOf = (id: string) =>
    parentLinks.filter((link) => link.childId === id && link.preferred).map((link) => link.parentId)
  const parents = parentsOf(rootPersonId)
  return [...new Set([rootPersonId, ...parents, ...parents.flatMap(parentsOf)])]
}
