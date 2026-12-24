import type { PlacedMark } from './family-tree-sight'

export type SlottedMark = PlacedMark & { slot: number }

/**
 * Which element of the page each card is in. A card keeps its own while it is mounted, and
 * the one of a card that left goes to the next that comes, so that moving over the drawing
 * makes few new elements.
 */
export class TreeSlots {
  private taken = new Map<string, number>()

  of(marks: readonly PlacedMark[]): SlottedMark[] {
    const before = this.taken
    const now = new Map<string, number>()
    const used = new Set<number>()
    for (const { mark } of marks) {
      const slot = before.get(mark.id)
      if (slot === undefined) continue
      now.set(mark.id, slot)
      used.add(slot)
    }
    let free = 0
    for (const { mark } of marks) {
      if (now.has(mark.id)) continue
      while (used.has(free)) free++
      now.set(mark.id, free)
      used.add(free)
    }
    this.taken = now
    return marks.map((one) => ({ ...one, slot: now.get(one.mark.id)! }))
  }
}
