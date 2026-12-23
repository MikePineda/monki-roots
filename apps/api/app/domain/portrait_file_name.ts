const STORED = /^([0-9a-f]{64})\.webp$/
const PARTIAL = /^\.partial-(\d{13})-[0-9a-f]+-[0-9a-f]{64}$/

/** No load runs for that long. */
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000

export function portraitFileName(sha256: string): string {
  return `${sha256}.webp`
}

/** The name of a file until its whole pack is accepted. `run` tells two loads apart. */
export function partialPortraitName(sha256: string, startedAt: Date, run: string): string {
  return `.partial-${String(startedAt.getTime()).padStart(13, '0')}-${run}-${sha256}`
}

/**
 * The files of a folder that nothing needs: images without a portrait, and what
 * a load that was killed left behind. Files with any other name are not ours.
 */
export function uselessPortraitFiles(
  names: readonly string[],
  referenced: ReadonlySet<string>,
  now: Date
): string[] {
  return names.filter((name) => {
    const sha256 = STORED.exec(name)?.[1]
    if (sha256 !== undefined) return !referenced.has(sha256)
    const startedAt = PARTIAL.exec(name)?.[1]
    return startedAt !== undefined && now.getTime() - Number(startedAt) > ABANDONED_AFTER_MS
  })
}
