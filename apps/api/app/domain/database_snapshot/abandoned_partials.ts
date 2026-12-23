import { snapshotFileName, snapshotTakenAt } from '#domain/database_snapshot/snapshot_file_name'

const PARTIAL = /^(.+)\.partial-[A-Za-z0-9]{6}$/

/** No snapshot runs for that long. */
const ABANDONED_AFTER_MS = 24 * 60 * 60 * 1000

/** The folder a snapshot is made in, before the six characters `mkdtemp` adds. */
export function partialPrefix(startedAt: Date): string {
  return `${snapshotFileName(startedAt)}.partial-`
}

/** Folders of snapshots that were killed: they hold a whole copy of the database. */
export function abandonedPartials(names: readonly string[], now: Date): string[] {
  return names.filter((name) => {
    const startedAt = snapshotTakenAt(PARTIAL.exec(name)?.[1] ?? '')
    return startedAt !== null && now.getTime() - startedAt.getTime() > ABANDONED_AFTER_MS
  })
}
