import { ancestorGenerations } from '../domain/genealogy/generations.ts'
import { buildTreeGraph, personIndex } from '../domain/genealogy/tree_graph.ts'
import type { Place, TreeData } from '../domain/genealogy/tree_graph.ts'

const YEAR = 500
const NAME = { givenName: 'Vexador', surname: 'Zandrobar', displayName: 'Vexador Zandrobar' }

/** What an export makes of a kingdom that shares its name with a town on another continent. */
const NAMESAKE: Place = {
  ...{ id: 'NAMESAKE', name: 'Kingdom of Zandrobar' },
  standardName: 'Zandrobar, Quarzel, Brazil',
  ...{ lat: -10.5, lng: -50.5, countryCode: 'BR', precision: 'point', approximate: false },
}

/**
 * The same tree where the ancestor born nearest to the year 500 was born in that kingdom.
 * The tree has to be deep enough to reach that century.
 */
export function withPlaceOutOfItsTime(tree: TreeData): TreeData {
  const graph = buildTreeGraph(tree)
  const distance = (id: string) => {
    const { birth } = graph.persons[personIndex(graph, id)]
    return Math.abs((birth?.year ?? Infinity) - YEAR)
  }
  const [oldest] = [...ancestorGenerations(graph, tree.rootPersonId).keys()].sort(
    (a, b) => distance(a) - distance(b) || (a < b ? -1 : 1)
  )
  if (distance(oldest) > 100) throw new RangeError('No ancestor was born around the year 500')
  return {
    ...tree,
    persons: tree.persons.map((person) =>
      person.id === oldest
        ? { ...person, ...NAME, birth: { ...person.birth!, placeId: NAMESAKE.id } }
        : person
    ),
    places: [...tree.places, NAMESAKE],
  }
}
