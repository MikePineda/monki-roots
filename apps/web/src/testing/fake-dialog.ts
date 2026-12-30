/** The modals that are open, the one on top at the end. */
let covering: HTMLDialogElement[] = []
const focusOfThePlatform = HTMLElement.prototype.focus

/**
 * jsdom has `<dialog>` without its methods. These do what a browser does as
 * far as a spec can see: Escape cancels, what a modal covers is inert and takes no
 * focus, closing gives the focus back.
 */
export function installFakeDialog(): void {
  const openers = new WeakMap<HTMLDialogElement, Element | null>()
  covering = []
  HTMLElement.prototype.focus = function (options) {
    const top = covering.filter((dialog) => dialog.open && dialog.isConnected).at(-1)
    if (top === undefined || top.contains(this)) focusOfThePlatform.call(this, options)
  }
  const onEscape = function (this: HTMLDialogElement, event: KeyboardEvent) {
    if (event.key !== 'Escape') return
    if (this.dispatchEvent(new Event('cancel', { cancelable: true }))) this.close()
  }
  HTMLDialogElement.prototype.showModal = function () {
    openers.set(this, document.activeElement)
    this.open = true
    covering.push(this)
    this.addEventListener('keydown', onEscape)
    this.querySelector<HTMLElement>('button, a[href], input')?.focus()
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    covering = covering.filter((dialog) => dialog !== this)
    this.removeEventListener('keydown', onEscape)
    const opener = openers.get(this)
    if (opener instanceof HTMLElement) opener.focus()
    this.dispatchEvent(new Event('close'))
  }
}
