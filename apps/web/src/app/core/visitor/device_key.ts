import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { DEVICE_KEY_BYTES, deviceKeyText, isDeviceKey } from '../../domain/visitor/device_key_text'

/** One key for the whole origin, whatever the tree: `localStorage`. */
export const DEVICE_KEY_STORAGE = 'monkiroots:device-key'

/**
 * A random text that says which links this device made, and nothing about who uses it.
 * Made once, at the first link, and kept for every tree of this origin; locking a tree
 * leaves it, or the device would lose sight of the links it gave away. It travels in a
 * header of the routes of the links and never in an address.
 */
@Injectable({ providedIn: 'root' })
export class DeviceKey {
  private readonly window = inject(DOCUMENT).defaultView
  /** Only what the storage did not take. */
  private unsaved: string | null = null
  private readonly kept = signal(true)

  /**
   * False once the storage refused the key: it lasts for this visit only, and the next
   * visit will not find the links that are made now. True until a key was needed.
   */
  readonly isKept = this.kept.asReadonly()

  /** The key of this device; the first call makes it. */
  read(): string {
    if (this.unsaved !== null) return this.unsaved
    const saved = this.saved()
    if (saved !== null) return saved
    const key = deviceKeyText(crypto.getRandomValues(new Uint8Array(DEVICE_KEY_BYTES)))
    if (!this.save(key)) {
      this.unsaved = key
      this.kept.set(false)
    }
    return key
  }

  /** Read every time: another tab may have made the key in between. */
  private saved(): string | null {
    try {
      const saved = this.window?.localStorage.getItem(DEVICE_KEY_STORAGE)
      return isDeviceKey(saved) ? saved : null
    } catch {
      return null
    }
  }

  private save(key: string): boolean {
    try {
      const storage = this.window?.localStorage
      if (storage === undefined) return false
      storage.setItem(DEVICE_KEY_STORAGE, key)
      return true
    } catch {
      return false
    }
  }
}
