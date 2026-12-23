import type { TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree, type SmallTreePerson } from '@monkiroots/shared/testing'

/** In the order of the chart: the father's side first, a father before a mother. */
const SURNAMES = ['Glim', 'Tarn', 'Fizz', 'Vex', 'Quand', 'Morp', 'Zand', 'Wob']

/** Everybody known up to the eight great-grandparents, who have a surname each. */
export function eightSurnames(): TreeData {
  // The places of a pedigree: 2 is the father of 1, and 3 the mother.
  const persons: Record<string, SmallTreePerson> = {}
  for (let place = 1; place < 8; place++) {
    persons[`p${place}`] = { father: `p${2 * place}`, mother: `p${2 * place + 1}` }
  }
  for (const [at, surname] of SURNAMES.entries()) persons[`p${8 + at}`] = { surname }
  return smallTree(persons)
}

/** Some hundreds of persons, many of them reached by several paths. */
export function collapsedFamily(seed = 6): TreeData {
  return syntheticTree({
    ...{ seed, personCount: 500, depth: 9, collapseRate: 0.3, spineLength: 70 },
  })
}
