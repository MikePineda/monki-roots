import { buildTreeGraph, NO_PERSON } from '../domain/genealogy/tree_graph.ts'
import type { TreeData } from '../domain/genealogy/tree_graph.ts'
import { SeededRandom } from './seeded_random.ts'

/** Generations from the youngest up in which people carry two surnames; before, one or a place. */
const TWO_SURNAME_GENERATIONS = 14
/** Above the first generations, this share has no surname at all. */
const WITHOUT_SURNAME_RATE = 0.15
/** Of the old generations, those named after a place of their own and not after their father. */
const TOPONYM_RATE = 0.4
const VARIANT_RATE = 0.1

const SURNAMES = [
  ...['Glimworth', 'Tarnáblix', 'Ombravel', 'Fizzlemoor', 'Quándrel', 'Vexlantis', 'Zandróbar'],
  ...['de la Morplington', 'del Skrindle', 'Wobble de Thorn', 'van der Krell', 'San Yortu'],
]
const TOWNS = ['Vexmouth', 'Tarn Hollow', 'Zandria', 'Quarzelia', 'Fizz']

/**
 * The same tree with surnames in the Hispanic tradition: the father's, then the
 * mother's, with particles, compounds, spelling variants, toponyms that nobody
 * else has, and ancestors without any. Only surnames and display names change.
 * Deterministic.
 */
export function withTwoSurnames(tree: TreeData, seed: number): TreeData {
  const random = new SeededRandom(seed + 3_000_017)
  const { persons, fatherOf, motherOf, topologicalOrder } = buildTreeGraph(tree)
  const generation = new Int32Array(persons.length)
  for (const row of topologicalOrder) {
    for (const parent of [fatherOf[row], motherOf[row]]) {
      if (parent !== NO_PERSON)
        generation[parent] = Math.max(generation[parent], generation[row] + 1)
    }
  }

  /** What each person passes on, also when their own record has no surname. */
  const passedOn = new Array<string>(persons.length).fill('')
  const recorded = new Array<string>(persons.length).fill('')
  // Parents first.
  for (const row of topologicalOrder.slice().reverse()) {
    const [father, mother] = [fatherOf[row], motherOf[row]]
    const isRecent = generation[row] < TWO_SURNAME_GENERATIONS
    // Surnames begin with the first recent generation: a toponym is not handed down to it.
    const isFirst =
      father === NO_PERSON || (isRecent && generation[father] >= TWO_SURNAME_GENERATIONS)
    const inherited = isFirst ? random.pick(SURNAMES) : passedOn[father]
    const own =
      !isRecent && random.chance(TOPONYM_RATE)
        ? `de ${random.pick(TOWNS)} ${random.between(1, 99_999)}`
        : inherited
    passedOn[row] = random.chance(VARIANT_RATE) ? variantOf(own, random) : own
    const second =
      mother === NO_PERSON || (isRecent && generation[mother] >= TWO_SURNAME_GENERATIONS)
        ? random.pick(SURNAMES)
        : passedOn[mother]
    if (generation[row] > 2 && random.chance(WITHOUT_SURNAME_RATE)) continue
    recorded[row] = isRecent ? `${passedOn[row]} ${second}` : passedOn[row]
  }
  return {
    ...tree,
    persons: persons.map((person, row) => ({
      ...person,
      surname: recorded[row],
      displayName: `${person.givenName} ${recorded[row]}`.trim(),
    })),
  }
}

/** Another case or no accents, which are the same surname; a doubled letter, which is not. */
function variantOf(surname: string, random: SeededRandom): string {
  const kind = random.between(0, 9)
  if (kind < 4) return surname.toUpperCase()
  if (kind < 9) return surname.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return `${surname}${surname.at(-1)}`
}
