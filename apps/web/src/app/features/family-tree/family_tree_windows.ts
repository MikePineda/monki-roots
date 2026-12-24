import { Injectable, inject } from '@angular/core'
import { TreeStore } from '../../core/tree/tree.store'
import type { TreeGrowth } from '../../domain/family_tree/tree_growth'
import type { TreeWindow } from '../../shared/ui/family-tree/family-tree-window'

const MOST_KEPT = 50
/** What grew on a drawing can be thousands of places. */
const MOST_GROWN = 5

/**
 * How each drawing was left, for whoever comes back to it. In memory alone: where
 * somebody looked goes neither into the address nor onto the device.
 */
@Injectable({ providedIn: 'root' })
export class FamilyTreeWindows {
  private readonly trees = inject(TreeStore)
  private readonly windows = new Map<string, TreeWindow>()
  private readonly growths = new Map<string, TreeGrowth>()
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

  /** What had grown around somebody at one starting depth. */
  growthOf(drawing: string): TreeGrowth | null {
    this.forgetOthers()
    return this.growths.get(drawing) ?? null
  }

  keepGrowth(drawing: string, growth: TreeGrowth): void {
    this.forgetOthers()
    this.growths.delete(drawing)
    if (growth.families.size > 0) this.growths.set(drawing, growth)
    if (this.growths.size <= MOST_GROWN) return
    const [oldest] = this.growths.keys()
    this.growths.delete(oldest)
    // How it was left says nothing about a drawing with less in it.
    for (const key of this.windows.keys()) if (key.startsWith(oldest)) this.windows.delete(key)
  }

  /** In another tree, or through other eyes, the same place is somewhere else. */
  private forgetOthers(): void {
    const owner = [this.trees.slug(), this.trees.version(), this.trees.viewer()].join('\n')
    if (owner !== this.owner) {
      this.windows.clear()
      this.growths.clear()
    }
    this.owner = owner
  }
}
