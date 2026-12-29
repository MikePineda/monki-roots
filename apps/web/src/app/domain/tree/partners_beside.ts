/**
 * Whoever the tree has beside a person: with a child of both, or as a couple. One of
 * them may be the other ancestor of somebody who descends from that person and is not in
 * the tree. Those who had a child with them first, and each of them once.
 */
export function partnersBeside<P extends { id: string }>(sheet: {
  coParents: readonly P[]
  partners: readonly P[]
}): P[] {
  const seen = new Set<string>()
  return [...sheet.coParents, ...sheet.partners].filter(({ id }) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}
