import { DOCUMENT, Injectable, inject, signal } from '@angular/core'
import { isShareFormat, type ShareFormat } from '../../domain/sharing/share_format'

const FORMAT_KEY = 'monkiroots:share-format'
const LINK_KEY = 'monkiroots:share-link'
const TEXT_KEY = 'monkiroots:share-text'

/**
 * How the sender likes to share, on this device and for every tree: nothing about
 * a tree is stored. Storage may be blocked: a choice then lasts for this visit only.
 */
@Injectable({ providedIn: 'root' })
export class SharePreferences {
  private readonly document = inject(DOCUMENT)

  private readonly chosenFormat = signal(this.readFormat())
  /** An address leaves the device only when the sender asks for it. */
  private readonly linkIsOn = signal(this.read(LINK_KEY) === 'on')
  private readonly textIsOn = signal(this.read(TEXT_KEY) !== 'off')

  readonly format = this.chosenFormat.asReadonly()
  readonly withLink = this.linkIsOn.asReadonly()
  readonly withText = this.textIsOn.asReadonly()

  choose(format: ShareFormat): void {
    this.chosenFormat.set(format)
    this.write(FORMAT_KEY, format)
  }

  addLink(isOn: boolean): void {
    this.linkIsOn.set(isOn)
    this.write(LINK_KEY, isOn ? 'on' : 'off')
  }

  sendText(isOn: boolean): void {
    this.textIsOn.set(isOn)
    this.write(TEXT_KEY, isOn ? 'on' : 'off')
  }

  private readFormat(): ShareFormat {
    const stored = this.read(FORMAT_KEY)
    return isShareFormat(stored) ? stored : 'post'
  }

  private read(key: string): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(key) ?? null
    } catch {
      return null
    }
  }

  private write(key: string, value: string): void {
    try {
      this.document.defaultView?.localStorage.setItem(key, value)
    } catch {
      // Storage blocked: nothing to remember.
    }
  }
}
