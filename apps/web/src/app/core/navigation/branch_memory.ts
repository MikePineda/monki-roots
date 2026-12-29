import { Injectable, computed, inject, signal } from '@angular/core'
import type { GrandparentBranch } from '@monkiroots/shared'
import { TreeStore } from '../tree/tree.store'

/**
 * Which of the four grandparents the pages of a tree are about: chosen once, on any page
 * that asks, and kept from page to page until the tree is left or the page is loaded again.
 * Never written anywhere: a tree leaves nothing on a device but its copy and its viewer.
 */
@Injectable({ providedIn: 'root' })
export class BranchMemory {
  private readonly store = inject(TreeStore)
  private readonly kept = signal<{ slug: string; branch: GrandparentBranch } | null>(null)

  /** `null` until one is chosen in the tree on screen. */
  readonly branch = computed(() => {
    const kept = this.kept()
    return kept !== null && kept.slug === this.store.slug() ? kept.branch : null
  })

  remember(branch: GrandparentBranch): void {
    const slug = this.store.slug()
    if (slug !== null && this.branch() !== branch) this.kept.set({ slug, branch })
  }
}
