/**
 * Positions of the `limit` persons nearest to the one `distances` starts
 * from, who comes first. Persons out of reach are left out.
 */
export function nearestPersons(distances: Int32Array, limit: number): number[] {
  const atDistance: number[][] = []
  for (const [row, distance] of distances.entries()) {
    // A farther group than `limit` persons can fill is never needed.
    if (distance === -1 || distance >= limit) continue
    const group = (atDistance[distance] ??= [])
    if (group.length < limit) group.push(row)
  }
  return atDistance.flat().slice(0, limit)
}
