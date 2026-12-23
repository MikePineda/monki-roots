import { DOCUMENT, Injectable, inject } from '@angular/core'

/** `dismissed`: the reader closed the share sheet of the device, which is no failure. */
export type ShareOutcome = 'shared' | 'dismissed' | 'failed'

/** How the address of a saved image stays valid, for browsers that read it after the click. */
const SAVED_ADDRESS_MS = 60_000

/** What the device can do with an image and a text. Nothing here talks to a server. */
@Injectable({ providedIn: 'root' })
export class DeviceSharing {
  private readonly document = inject(DOCUMENT)

  /** Many browsers share links and no files, and some say so with an error. */
  canShare(file: File): boolean {
    const navigator = this.navigator
    try {
      return (
        typeof navigator?.share === 'function' && navigator.canShare?.({ files: [file] }) === true
      )
    } catch {
      return false
    }
  }

  /** Only the file: with a text beside it some messengers send the text and drop the image. */
  async share(file: File): Promise<ShareOutcome> {
    try {
      await this.navigator!.share({ files: [file] })
      return 'shared'
    } catch (error) {
      return (error as Partial<Error> | null)?.name === 'AbortError' ? 'dismissed' : 'failed'
    }
  }

  save(file: File): void {
    const address = URL.createObjectURL(file)
    const link = this.document.createElement('a')
    link.href = address
    link.download = file.name
    link.click()
    setTimeout(() => URL.revokeObjectURL(address), SAVED_ADDRESS_MS)
  }

  async copy(text: string): Promise<boolean> {
    try {
      await this.navigator!.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }

  private get navigator(): Navigator | undefined {
    return this.document.defaultView?.navigator
  }
}
