import { NO_PERSON, personIndex } from './tree_graph.ts'
import type { TreeGraph } from './tree_graph.ts'

export type ParentStep = 'father' | 'mother'

/** Ahnentafel number of the root. The father of `n` is `2n`, the mother `2n + 1`. */
export const AHNENTAFEL_ROOT = 1n

export function fatherNumber(number: bigint): bigint {
  assertNumber(number)
  return number * 2n
}

export function motherNumber(number: bigint): bigint {
  assertNumber(number)
  return number * 2n + 1n
}

/** Number of the child below, or `null` for the root. */
export function childNumber(number: bigint): bigint | null {
  assertNumber(number)
  return number === AHNENTAFEL_ROOT ? null : number / 2n
}

/** The steps from the root up to that position. */
export function ahnentafelToPath(number: bigint): ParentStep[] {
  return Array.from(stepDigits(number), (digit) => (digit === '0' ? 'father' : 'mother'))
}

export function pathToAhnentafel(path: readonly ParentStep[]): bigint {
  return BigInt(`0b1${path.map((step) => (step === 'father' ? '0' : '1')).join('')}`)
}

export function ahnentafelGeneration(number: bigint): number {
  return stepDigits(number).length
}

export function ahnentafelSide(number: bigint): 'self' | 'paternal' | 'maternal' {
  const digits = stepDigits(number)
  if (digits === '') return 'self'
  return digits.startsWith('0') ? 'paternal' : 'maternal'
}

/** Id of the person in that position above the root, or `null` when nobody is known there. */
export function ancestorAtAhnentafel(
  graph: TreeGraph,
  rootId: string,
  number: bigint
): string | null {
  let person = personIndex(graph, rootId)
  for (const step of ahnentafelToPath(number)) {
    person = step === 'father' ? graph.fatherOf[person] : graph.motherOf[person]
    if (person === NO_PERSON) return null
  }
  return graph.persons[person].id
}

/** In binary, the digits after the leading 1 are the steps: 0 father, 1 mother. */
function stepDigits(number: bigint): string {
  assertNumber(number)
  return number.toString(2).slice(1)
}

function assertNumber(number: bigint): void {
  if (number < AHNENTAFEL_ROOT) throw new RangeError('Ahnentafel numbers start at 1')
}
