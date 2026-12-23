import { snapshotTakenAt } from '#domain/database_snapshot/snapshot_file_name'

/** However old they are: a schedule that stopped must not end with no backup. */
export const ALWAYS_KEPT = 3

const DAY_MS = 24 * 60 * 60 * 1000

/** The snapshots to delete among the files of a folder, newest first. */
export function expiredSnapshots(names: readonly string[], now: Date, keepDays: number): string[] {
  const oldest = now.getTime() - keepDays * DAY_MS
  return names
    .flatMap((name) => {
      const takenAt = snapshotTakenAt(name)
      return takenAt === null ? [] : [{ name, takenAt: takenAt.getTime() }]
    })
    .sort((a, b) => b.takenAt - a.takenAt)
    .slice(ALWAYS_KEPT)
    .filter(({ takenAt }) => takenAt < oldest)
    .map(({ name }) => name)
}
