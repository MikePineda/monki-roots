import { Injectable, inject } from '@angular/core'
import { TreeStore } from '../../core/tree/tree.store'
import type { TreeWindow } from '../../shared/ui/family-tree/family-tree-window'

const MOST_KEPT = 50

/**
 * How each drawing was left, for whoever comes back to it. In memory alone: where
 * somebody looked goes neither into the address nor onto the device.
 */
@Injectable({ providedIn: 'root' })
export class FamilyTreeWindows {
  private readonly trees = inject(TreeStore)
  private readonly windows = new Map<string, TreeWindow>()
  private owner = ''

  of(drawing: string): TreeWindow | null {
    this.forgetOthers()
    return this.windows.get(drawing) ?? null
  }

  keep(drawing: string, window: TreeWindow | null): void {
    this.forgetOthers()
    this.windows.delete(drawing)
    if (window !== null) this.windows.set(drawing, window)
    if (this.windows.size > MOST_KEPT) this.windows.delete(this.windows.keys().next().value!)
  }

  /** In another tree, or through other eyes, the same place is somewhere else. */
  private forgetOthers(): void {
    const owner = [this.trees.slug(), this.trees.version(), this.trees.viewer()].join('\n')
    if (owner !== this.owner) this.windows.clear()
    this.owner = owner
  }
}
