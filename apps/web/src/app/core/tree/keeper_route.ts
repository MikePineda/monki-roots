import { inject } from '@angular/core'
import type { CanMatchFn } from '@angular/router'
import { TreeGate } from './tree_gate'

/**
 * An address that exists for whoever keeps the tree and for nobody else. For the rest it
 * matches no page, so it ends where any address that nobody wrote does: nothing says that
 * there is something they may not see.
 */
export async function keeperRoute(...[, , { params }]: Parameters<CanMatchFn>): Promise<boolean> {
  const slug: unknown = params['slug']
  return typeof slug === 'string' && inject(TreeGate).keeps(slug)
}
