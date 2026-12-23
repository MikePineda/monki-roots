const NAME = /^monki-roots-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.sqlite\.gz$/

/** `monki-roots-20261223T040506Z.sqlite.gz`: in UTC, so names sort by age. */
export function snapshotFileName(takenAt: Date): string {
  const stamp = takenAt.toISOString().replace(/\.\d+Z$/, 'Z')
  return `monki-roots-${stamp.replace(/[-:]/g, '')}.sqlite.gz`
}

/** When the snapshot with this name was taken, or `null` for any other file. */
export function snapshotTakenAt(name: string): Date | null {
  const parts = NAME.exec(name)
  if (parts === null) return null
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number)
  const takenAt = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  // A date that does not exist rolls over into another one.
  return snapshotFileName(takenAt) === name ? takenAt : null
}
