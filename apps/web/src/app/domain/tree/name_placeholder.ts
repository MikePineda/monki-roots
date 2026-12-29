import { deviceOnlyKind } from './device_only_person'

/**
 * What stands where a person has no name to show, as a key of the catalogs: the server
 * hides the names of the living, somebody may have none, and whoever exists on a device
 * only never had one: "you", and a relative who is not in the tree.
 */
export function namePlaceholderKey({ id, living }: { id: string; living: boolean }): string {
  switch (deviceOnlyKind(id)) {
    case 'viewer':
      return 'viewer.you'
    case 'between':
      return 'viewer.between'
    case null:
      return living ? 'thread.living' : 'thread.unnamed'
  }
}
