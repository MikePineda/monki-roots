export interface PortraitContent {
  personId: string
  sha256: string
}

export interface PortraitChanges<T extends PortraitContent> {
  /** Of people who had none. */
  stored: T[]
  /** Of people who had another one. */
  replaced: T[]
  unchanged: number
  /** People whose portrait goes. */
  removed: string[]
}

/**
 * What loading a pack changes. `packed` are its portraits of known people, and
 * `named` everybody in it: with `prune`, whoever is not named loses theirs.
 */
export function portraitChanges<T extends PortraitContent>(
  current: ReadonlyMap<string, string>,
  packed: readonly T[],
  { named, prune }: { named: ReadonlySet<string>; prune: boolean }
): PortraitChanges<T> {
  return {
    stored: packed.filter(({ personId }) => !current.has(personId)),
    replaced: packed.filter(({ personId, sha256 }) => {
      const before = current.get(personId)
      return before !== undefined && before !== sha256
    }),
    unchanged: packed.filter(({ personId, sha256 }) => current.get(personId) === sha256).length,
    removed: prune ? [...current.keys()].filter((personId) => !named.has(personId)) : [],
  }
}
