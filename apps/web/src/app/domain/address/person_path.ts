import { shareablePersonId } from '../tree/device_only_person'
import { PERSON_PATH, treePath } from './tree_path'

/**
 * The page of a person, and `null` for whoever exists on a device only: they have no
 * page, and their id means nothing to the next reader of an address.
 */
export function personPath(slug: string, personId: string): string | null {
  const id = shareablePersonId(personId)
  return id === null ? null : `${treePath(slug)}/${PERSON_PATH}/${encodeURIComponent(id)}`
}
