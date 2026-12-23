import type { TreeGraph } from '../tree_graph.ts'
import { spellingsOf, surnameGroups } from './surname_groups.ts'

const TOP = 5

export interface GenerationSurnames {
  /** 1 for the parents. */
  generation: number
  /** Ancestors whose nearest generation this is: each one counts once in the whole tree. */
  ancestors: number
  withSurname: number
  /** Different surnames among them. */
  distinct: number
  /** Up to five, most carriers in this generation first, then as in `ancestorSurnames`. */
  top: { surname: string; key: string; ancestors: number }[]
}

/** The surnames of each generation, up to the last one with a known ancestor. */
export function surnamesByGeneration(graph: TreeGraph, viewerId: string): GenerationSurnames[] {
  const { groups, ancestors, generationOf } = surnameGroups(graph, viewerId)
  const generations: GenerationSurnames[] = []
  /** For each generation, how many carry each group, in the order of the ranking. */
  const counts: Map<number, number>[] = []
  for (const row of ancestors) {
    const at = generationOf[row] - 1
    // Whoever is in a generation has a child in the one below, so none is skipped for long.
    while (generations.length <= at) {
      const generation = generations.length + 1
      generations.push({ generation, ancestors: 0, withSurname: 0, distinct: 0, top: [] })
      counts.push(new Map())
    }
    generations[at].ancestors++
  }
  for (const [group, { carriers }] of groups.entries()) {
    for (const row of carriers) {
      const at = generationOf[row] - 1
      generations[at].withSurname++
      counts[at].set(group, (counts[at].get(group) ?? 0) + 1)
    }
  }

  const spellings = new Map<number, string>()
  const surnameOfGroup = (group: number) => {
    let surname = spellings.get(group)
    if (surname === undefined) {
      surname = spellingsOf(graph, groups[group].carriers)[0]
      spellings.set(group, surname)
    }
    return surname
  }
  for (const [at, generation] of generations.entries()) {
    generation.distinct = counts[at].size
    generation.top = [...counts[at]]
      .sort(([a, first], [b, second]) => second - first || a - b)
      .slice(0, TOP)
      .map(([group, carriers]) => ({
        surname: surnameOfGroup(group),
        key: groups[group].key,
        ancestors: carriers,
      }))
  }
  return generations
}
