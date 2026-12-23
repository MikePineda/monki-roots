import { DestroyRef, InjectionToken, inject } from '@angular/core'

/** Tells the other tabs of this browser that a tree was closed. */
export interface TreeLockChannel {
  /** Reaches every other tab, never this one. */
  announce(slug: string): void
  /** Calls back when another tab closes a tree. */
  listen(onLock: (slug: string) => void): void
}

export const TREE_LOCK_CHANNEL_NAME = 'monkiroots:tree-locked'

export const TREE_LOCK_CHANNEL = new InjectionToken<TreeLockChannel>('TREE_LOCK_CHANNEL', {
  providedIn: 'root',
  factory: () => {
    const channel = new BroadcastTreeLockChannel()
    inject(DestroyRef).onDestroy(() => channel.close())
    return channel
  },
})

/** Without `BroadcastChannel` each tab finds out at its next request, as with a changed passphrase. */
export class BroadcastTreeLockChannel implements TreeLockChannel {
  readonly #channel =
    typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(TREE_LOCK_CHANNEL_NAME)

  announce(slug: string): void {
    this.#channel?.postMessage(slug)
  }

  listen(onLock: (slug: string) => void): void {
    this.#channel?.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
      if (typeof data === 'string') onLock(data)
    })
  }

  close(): void {
    this.#channel?.close()
  }
}
