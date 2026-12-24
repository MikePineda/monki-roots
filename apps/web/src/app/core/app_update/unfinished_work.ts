import { DOCUMENT, Injectable, inject } from '@angular/core'
import { EntryText } from '../navigation/entry_text'

/** Fields that hold a text. A slider or a switch always has a value, and typing is not how it got it. */
const TEXT_FIELDS =
  'textarea, input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="hidden"])'

/**
 * What loading the page again would cost the person. This is the whole list, and
 * an update never interrupts anything on it:
 *
 * 1. an open dialog: every sheet is one, the share sheet too;
 * 2. a text in a field, such as a search or half a passphrase;
 * 3. a text the page keeps beside its address, such as the surname that is open:
 *    a page that loads again does not read it (`EntryText`);
 * 4. what was begun and has no answer yet (`begin`): entering or closing a tree,
 *    and an image on its way to the device.
 */
@Injectable({ providedIn: 'root' })
export class UnfinishedWork {
  private readonly document = inject(DOCUMENT)
  private readonly entry = inject(EntryText)
  private readonly begun = new Set<symbol>()

  isAny(): boolean {
    return (
      this.begun.size > 0 ||
      this.document.querySelector('dialog[open]') !== null ||
      this.entry.isHeld() ||
      this.hasTypedText()
    )
  }

  /** Something that a reload would cut short. Gives what says that it is over. */
  begin(): () => void {
    const work = Symbol()
    this.begun.add(work)
    return () => void this.begun.delete(work)
  }

  private hasTypedText(): boolean {
    const fields = this.document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      TEXT_FIELDS
    )
    return [...fields].some(({ value }) => value !== '')
  }
}
