import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { TREE_LOCK_CHANNEL } from '../tree/tree_lock_channel'

/** localStorage key of the trees this device has opened. */
export const OPENED_TREES_KEY = 'monkiroots:trees'

/** Enough for a link, and nothing about the persons in the tree. */
export interface OpenedTree {
  slug: string
  name: string
}

/**
 * The trees opened on this device, the last one first. The server has no list
 * to ask for. A tree closed in another tab leaves the list of this one too.
 * Storage may be blocked: then the list lasts for this visit only.
 */
@Injectable({ providedIn: 'root' })
export class OpenedTrees {
  private readonly document = inject(DOCUMENT)
  private readonly trees = signal<readonly OpenedTree[]>(this.read())

  readonly list = this.trees.asReadonly()

  constructor() {
    inject(TREE_LOCK_CHANNEL).listen((slug) => this.forget(slug))
  }

  remember({ slug, name }: OpenedTree): void {
    this.write([{ slug, name }, ...this.others(slug)])
  }

  forget(slug: string): void {
    this.write(this.others(slug))
  }

  /** Read again: another tab may have changed the list. */
  private others(slug: string): OpenedTree[] {
    return this.read().filter((tree) => tree.slug !== slug)
  }

  private read(): OpenedTree[] {
    try {
      const stored: unknown = JSON.parse(
        this.document.defaultView?.localStorage.getItem(OPENED_TREES_KEY) ?? '[]'
      )
      return Array.isArray(stored)
        ? stored.filter(isOpenedTree).map(({ slug, name }) => ({ slug, name }))
        : []
    } catch {
      return []
    }
  }

  private write(trees: OpenedTree[]): void {
    this.trees.set(trees)
    try {
      const storage = this.document.defaultView?.localStorage
      if (trees.length === 0) storage?.removeItem(OPENED_TREES_KEY)
      else storage?.setItem(OPENED_TREES_KEY, JSON.stringify(trees))
    } catch {
      // Storage blocked: nothing to remember.
    }
  }
}

function isOpenedTree(value: unknown): value is OpenedTree {
  if (typeof value !== 'object' || value === null) return false
  const { slug, name } = value as Partial<OpenedTree>
  return typeof slug === 'string' && slug !== '' && typeof name === 'string'
}
