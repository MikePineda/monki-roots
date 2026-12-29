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

export function requireTreeSlug(slug: string): string {
  if (isTreeSlug(slug)) return slug
  throw new TreeOperationError(
    'E_INVALID_SLUG',
    'The slug has 3 to 40 characters: lowercase letters, digits and hyphens'
  )
}

/** Without the blanks around it. */
export function requireTreeName(name: string): string {
  const trimmed = name.trim()
  if (trimmed !== '' && trimmed.length <= 120) return trimmed
  throw new TreeOperationError('E_INVALID_TREE_NAME', 'The name has 1 to 120 characters')
}

/** Checks what the owner typed for a new tree. */
export function requireTreeDetails({ slug, name, rootPersonId }: TreeDetails): TreeDetails {
  const checked = { slug: requireTreeSlug(slug), name: requireTreeName(name) }
  if (rootPersonId.trim() === '') {
    throw new TreeOperationError('E_INVALID_ROOT', 'The root is the id of a person of the tree')
  }
  return { ...checked, rootPersonId: rootPersonId.trim() }
}

/** Years are signed and there is no year 0. */
export function requireLegendCutoffYear(year: number): number {
  if (!Number.isInteger(year) || year === 0 || Math.abs(year) > 9999) {
    throw new TreeOperationError('E_INVALID_LEGEND_CUTOFF', 'The legend cutoff is a whole year')
  }
  return year
}
