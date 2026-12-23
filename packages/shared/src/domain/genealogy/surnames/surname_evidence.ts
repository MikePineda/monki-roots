import { canEndSurname, isConjunction } from './surname_particles.ts'

/*
 * Where the paternal surname ends in a field, told by the fields of relatives.
 * All of it works on folded words as recorded, never on somebody's answer, and
 * gives a number of words: 0 when the fields do not tell.
 */
type Words = readonly string[]

/**
 * The first words that both fields share, when they can be a surname: "Glim Tarn"
 * and "Glim Fizz" share one, "de la Tarn" and "de la Fizz" or "Duke of Tarn" and
 * "Duke of Fizz" none.
 */
export function sharedSurnameWords(a: Words, b: Words): number {
  return surnameWordsWithin(a, commonStart(a, b))
}

/** The words before the mother's surname, when the field ends with it. */
export function wordsBeforeSurname(field: Words, mothers: Words): number {
  const count = field.length - mothers.length
  if (count <= 0) return 0
  for (let at = 0; at < mothers.length; at++) if (field[count + at] !== mothers[at]) return 0
  return surnameWordsWithin(field, count)
}

/**
 * Of a father: the fewest words that the field of a child begins with too. A child
 * who shares no surname with him carries another one, and says nothing about his.
 */
export function fatherWordsInChildren(field: Words, children: readonly Words[]): number {
  const shared = children
    .map((child) => sharedSurnameWords(field, child))
    .filter((words) => words > 0)
  return shared.length > 0 ? Math.min(...shared) : 0
}

export interface ChildOfMother {
  field: Words
  /** The field of the child's father; `null` when nobody recorded one. */
  father: Words | null
}

/**
 * Of a mother: the first words of her field with which her children's end, after
 * words that begin their father's. A child who carries nothing after the father's
 * part, or whose father's part is unknown, says nothing; the others must agree.
 */
export function motherWordsInChildren(field: Words, children: readonly ChildOfMother[]): number {
  let agreed = 0
  for (const { field: child, father } of children) {
    const fromFather = father === null ? 0 : commonStart(child, father)
    if (surnameWordsWithin(child, fromFather) === 0) continue
    const count = motherWordsInChild(field, child, fromFather)
    if (count === 0 && fromFather === child.length) continue
    if (count === 0 || (agreed !== 0 && agreed !== count)) return 0
    agreed = count
  }
  return agreed
}

function motherWordsInChild(field: Words, child: Words, fromFather: number): number {
  for (let count = Math.min(field.length, child.length - 1); count > 0; count--) {
    if (!canEndSurname(field[count - 1])) continue
    const before = wordsBeforeSurname(child, field.slice(0, count))
    if (before > 0 && before <= fromFather) return count
  }
  return 0
}

function commonStart(a: Words, b: Words): number {
  let count = 0
  while (count < a.length && count < b.length && a[count] === b[count]) count++
  return count
}

/** The first `count` words without a conjunction at the end; 0 when they end in a particle. */
function surnameWordsWithin(words: Words, count: number): number {
  let end = count
  while (end > 0 && isConjunction(words[end - 1])) end--
  return end > 0 && canEndSurname(words[end - 1]) ? end : 0
}
