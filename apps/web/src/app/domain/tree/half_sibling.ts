import { NO_PERSON, type TreeGraph } from '@monkiroots/shared'

/** Two siblings are half siblings when one side is known for both and differs: the rule of `kinshipFrom`. */
export function isHalfSibling({ fatherOf, motherOf }: TreeGraph, a: number, b: number): boolean {
  return [fatherOf, motherOf].some(
    (parentOf) =>
      parentOf[a] !== NO_PERSON && parentOf[b] !== NO_PERSON && parentOf[a] !== parentOf[b]
  )
}
