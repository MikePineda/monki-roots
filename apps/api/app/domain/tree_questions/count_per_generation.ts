/** Nearest first. Generation 0, the person themselves, is left out. */
export function countPerGeneration(
  generations: Iterable<number | null>
): { generation: number; persons: number }[] {
  const counts = new Map<number, number>()
  for (const generation of generations) {
    if (generation) counts.set(generation, (counts.get(generation) ?? 0) + 1)
  }
  return Array.from(counts, ([generation, persons]) => ({ generation, persons })).sort(
    (a, b) => a.generation - b.generation
  )
}
