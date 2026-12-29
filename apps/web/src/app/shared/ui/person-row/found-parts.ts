/** From one index of a name up to, and not including, another. */
export type FoundRange = readonly [start: number, end: number]

export interface NamePart {
  text: string
  /** These letters are what somebody looked for. */
  found: boolean
}

/**
 * A name cut where the letters somebody looked for begin and end, in its order and without
 * losing a letter. Ranges may come in any order, touch, overlap or reach past the name.
 */
export function foundParts(name: string, found: readonly FoundRange[]): NamePart[] {
  const ranges = found
    .map(([start, end]) => [Math.max(0, start), Math.min(name.length, end)] as const)
    .filter(([start, end]) => start < end)
    .sort((a, b) => a[0] - b[0])
  const parts: NamePart[] = []
  let at = 0
  for (const [start, end] of ranges) {
    if (end <= at) continue
    const from = Math.max(start, at)
    if (from > at) parts.push({ text: name.slice(at, from), found: false })
    const last = parts.at(-1)
    if (last?.found) last.text += name.slice(from, end)
    else parts.push({ text: name.slice(from, end), found: true })
    at = end
  }
  if (at < name.length || parts.length === 0) parts.push({ text: name.slice(at), found: false })
  return parts
}
