/** The value is no snapshot this build can read: another version, damaged, or something else. */
export class UnsupportedSnapshotVersionError extends Error {
  readonly code = 'E_UNSUPPORTED_SNAPSHOT_VERSION'
  /** The version found, or `undefined` when the value is no snapshot at all. */
  readonly version: unknown

  constructor(version: unknown) {
    super('This build reads undamaged snapshots of versions 1 and 2 only')
    this.name = 'UnsupportedSnapshotVersionError'
    this.version = version
  }
}
