import { TreeOperationError } from '#domain/tree_operation_error'

const SLUG = /^[a-z0-9-]{3,40}$/

export function isTreeSlug(value: string): boolean {
  return SLUG.test(value)
}

export interface TreeDetails {
  slug: string
  name: string
  rootPersonId: string
}

/** Checks what the owner typed for a new tree. */
export function requireTreeDetails({ slug, name, rootPersonId }: TreeDetails): TreeDetails {
  if (!isTreeSlug(slug)) {
    throw new TreeOperationError(
      'E_INVALID_SLUG',
      'The slug has 3 to 40 characters: lowercase letters, digits and hyphens'
    )
  }
  if (name.trim() === '' || name.trim().length > 120) {
    throw new TreeOperationError('E_INVALID_TREE_NAME', 'The name has 1 to 120 characters')
  }
  if (rootPersonId.trim() === '') {
    throw new TreeOperationError('E_INVALID_ROOT', 'The root is the id of a person of the tree')
  }
  return { slug, name: name.trim(), rootPersonId: rootPersonId.trim() }
}

/** Years are signed and there is no year 0. */
export function requireLegendCutoffYear(year: number): number {
  if (!Number.isInteger(year) || year === 0 || Math.abs(year) > 9999) {
    throw new TreeOperationError('E_INVALID_LEGEND_CUTOFF', 'The legend cutoff is a whole year')
  }
  return year
}
