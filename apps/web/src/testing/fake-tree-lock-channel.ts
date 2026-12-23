import type { TreeLockChannel } from '../app/core/tree/tree_lock_channel'

/** The tabs of one browser: what a channel announces reaches every other one, at once. */
export class FakeBrowserTabs {
  readonly announced: string[] = []
  private readonly tabs = new Map<TreeLockChannel, ((slug: string) => void)[]>()

  newTab(): TreeLockChannel {
    const tab: TreeLockChannel = {
      announce: (slug) => {
        this.announced.push(slug)
        for (const [other, listeners] of this.tabs) {
          if (other !== tab) for (const onLock of listeners) onLock(slug)
        }
      },
      listen: (onLock) => this.tabs.get(tab)!.push(onLock),
    }
    this.tabs.set(tab, [])
    return tab
  }
}
