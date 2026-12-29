import { DOCUMENT, Injectable, inject } from '@angular/core'
import { UnfinishedWork } from '../app_update/unfinished_work'

/**
 * `dismissed`: the reader closed the share sheet of the device, or pressed again while it was
 * open. Neither is a failure.
 */
export type ShareOutcome = 'shared' | 'dismissed' | 'failed'

/** What a browser calls those two. */
const DISMISSED = ['AbortError', 'InvalidStateError']

/** How long the address of a saved image stays valid, for browsers that read it after the click. */
const SAVED_ADDRESS_MS = 60_000

/** What the device can do with an image and a text. Nothing here talks to a server. */
@Injectable({ providedIn: 'root' })
export class DeviceSharing {
  private readonly document = inject(DOCUMENT)
  private readonly work = inject(UnfinishedWork)
  /** Addresses of saved images that still work, and what ends each. */
  private readonly saved = new Map<string, () => void>()

  /** Many browsers share links and no files, or no text with them, and some say so with an error. */
  canShare(files: readonly File[], text: string | null = null): boolean {
    const navigator = this.navigator
    try {
      return (
        typeof navigator?.share === 'function' &&
        navigator.canShare?.(shareData(files, text)) === true
      )
    } catch {
      return false
    }
  }

  /** The images, with a text when there is one, or a text alone. */
  async share(files: readonly File[], text: string | null = null): Promise<ShareOutcome> {
    try {
      await this.navigator!.share(shareData(files, text))
      return 'shared'
    } catch (error) {
      const name = (error as Partial<Error> | null)?.name ?? ''
      return DISMISSED.includes(name) ? 'dismissed' : 'failed'
    }
  }

  /** The address of the image lasts a minute, or until `forgetSaved`. */
  save(file: File): void {
    const address = URL.createObjectURL(file)
    const link = this.document.createElement('a')
    link.href = address
    link.download = file.name
    link.click()
    const timer = setTimeout(() => this.forget(address), SAVED_ADDRESS_MS)
    // The browser says nothing when it has read it, and a page that leaves takes the address along.
    const done = this.work.begin()
    this.saved.set(address, () => {
      clearTimeout(timer)
      done()
    })
  }

  /** Nothing of a tree stays readable in this tab once the tree closes. */
  forgetSaved(): void {
    for (const address of [...this.saved.keys()]) this.forget(address)
  }

  async copy(text: string): Promise<boolean> {
    try {
      await this.navigator!.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }

  private forget(address: string): void {
    this.saved.get(address)?.()
    this.saved.delete(address)
    URL.revokeObjectURL(address)
  }

  private get navigator(): Navigator | undefined {
    return this.document.defaultView?.navigator
  }
}

/**
 * Never the `url` field, not even for a link: whoever gets one tends to send it and drop the
 * image. A text that goes alone goes without a list of files: there is none to offer.
 */
function shareData(files: readonly File[], text: string | null): ShareData {
  return {
    ...(files.length === 0 && text !== null ? {} : { files: [...files] }),
    ...(text === null ? {} : { text }),
  }
}
