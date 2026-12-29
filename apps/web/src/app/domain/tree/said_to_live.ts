import { deviceOnlyKind } from './device_only_person'

/**
 * Whether a page says of somebody that they are alive. A relative between a viewer and
 * the tree counts as living for every rule that protects the living, and nobody knows
 * whether they are: the page says nothing.
 */
export function isSaidToLive({ id, living }: { id: string; living: boolean }): boolean {
  return living && deviceOnlyKind(id) !== 'between'
}
