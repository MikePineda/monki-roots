/** What somebody on the way up is to the one below. */
export type LineStep = 'mother' | 'father'

/** How far below a person of the tree a viewer may say they are: child, grandchild, great-grandchild. */
export const DESCENDANT_STEPS = [1, 2, 3] as const

export type DescendantSteps = (typeof DESCENDANT_STEPS)[number]

/**
 * The way from somebody the tree does not have up to a person it has, the nearest first:
 * `['mother', 'father']` is "my mother's father". The person said every step of it, so
 * nothing about a side of their family is a guess.
 */
export type DescendantLine = readonly LineStep[]

const LETTERS = { m: 'mother', f: 'father' } as const
const CODE = /^[mf]{1,3}$/

/** Takes anything: it is read from storage, from an address and from a message. */
export function isDescendantSteps(value: unknown): value is DescendantSteps {
  return DESCENDANT_STEPS.some((steps) => steps === value)
}

export function isDescendantLine(value: unknown): value is LineStep[] {
  return (
    Array.isArray(value) &&
    isDescendantSteps(value.length) &&
    value.every((step) => step === 'mother' || step === 'father')
  )
}

/** A letter for each step, as an address and a device write it: `mf`. */
export function lineCode(line: DescendantLine): string {
  return line.map((step) => step[0]).join('')
}

/** `null` for whatever is not one to three letters `m` and `f`. */
export function readLineCode(code: unknown): LineStep[] | null {
  if (typeof code !== 'string' || !CODE.test(code)) return null
  return [...code].map((letter) => LETTERS[letter as keyof typeof LETTERS])
}

/**
 * Every line of that many steps that ends in a mother, in a father, or in either for a
 * person whose gender the tree does not know. The mother's side first at each step.
 */
export function linesTo(
  gender: 'female' | 'male' | 'unknown',
  steps: DescendantSteps
): LineStep[][] {
  const ends: LineStep[] =
    gender === 'female' ? ['mother'] : gender === 'male' ? ['father'] : ['mother', 'father']
  let lines: LineStep[][] = [[]]
  for (let step = 1; step < steps; step++) {
    lines = lines.flatMap((line) => [
      [...line, 'mother' as const],
      [...line, 'father' as const],
    ])
  }
  return lines.flatMap((line) => ends.map((end) => [...line, end]))
}
