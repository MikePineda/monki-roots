/**
 * jsdom has no real full screen. This is the one of a browser as far as a spec can see:
 * asking for it answers later, and every change is told with `fullscreenchange`.
 */
export function installFakeFullscreen({ isRefused = false } = {}) {
  const root = document.documentElement
  let element: Element | null = null
  const change = (to: Element | null) => {
    if (element === to) return
    element = to
    document.dispatchEvent(new Event('fullscreenchange'))
  }
  const asked = vi.fn(async function (this: Element) {
    await Promise.resolve()
    if (isRefused) throw new TypeError('Permissions check failed')
    change(this)
  })
  const left = vi.fn(async () => change(null))
  const define = (target: object, name: string, property: PropertyDescriptor) =>
    Object.defineProperty(target, name, { configurable: true, ...property })
  define(document, 'fullscreenElement', { get: () => element })
  define(document, 'exitFullscreen', { value: left })
  define(root, 'requestFullscreen', { value: asked })
  return {
    asked,
    left,
    isOn: () => element !== null,
    /** Escape, a swipe or the button of the browser: the page is only told. */
    leaveByBrowser: () => change(null),
    remove: () => {
      for (const name of ['fullscreenElement', 'exitFullscreen'])
        Reflect.deleteProperty(document, name)
      Reflect.deleteProperty(root, 'requestFullscreen')
    },
  }
}
