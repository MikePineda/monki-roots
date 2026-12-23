import type { GrandparentSlot } from '../tree/grandparent_slot'

/**
 * Places in a fan are Ahnentafel numbers: the centre is 1, the father of `n`
 * is `2n` and the mother `2n + 1`.
 */
export const CENTRE = 1

/** Towards which relative a selection moves. */
export type FanStep = 'child' | 'father' | 'mother' | 'out' | 'previous' | 'next'

/** 0 for the centre, 1 for the parents. */
export function generationAt(position: number): number {
  return 31 - Math.clz32(position)
}

/** The grandparent of the centre a place descends through; `null` for the centre and the parents. */
export function slotAt(position: number): GrandparentSlot | null {
  const generation = generationAt(position)
  return generation < 2 ? null : (((position >> (generation - 2)) - 3) as GrandparentSlot)
}

/**
 * The place one step away, or `null` when nobody is known there. `out` takes
 * whichever parent is known, the father first. `previous` and `next` go
 * around the same generation and skip the gaps.
 */
export function stepFrom(
  position: number,
  step: FanStep,
  isKnown: (position: number) => boolean
): number | null {
  const father = 2 * position
  switch (step) {
    case 'child':
      return position === CENTRE ? null : position >> 1
    case 'father':
      return isKnown(father) ? father : null
    case 'mother':
      return isKnown(father + 1) ? father + 1 : null
    case 'out':
      return [father, father + 1].find(isKnown) ?? null
    case 'previous':
      return around(position, -1, isKnown)
    case 'next':
      return around(position, 1, isKnown)
  }
}

function around(
  position: number,
  direction: 1 | -1,
  isKnown: (position: number) => boolean
): number | null {
  const size = 2 ** generationAt(position)
  for (let steps = 1; steps < size; steps++) {
    const at = size + ((position - size + direction * steps + size) % size)
    if (isKnown(at)) return at
  }
  return null
}
