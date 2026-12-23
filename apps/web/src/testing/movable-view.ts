/**
 * jsdom lays nothing out: every box is empty and nothing scrolls. This gives the
 * elements of each selector a row of 80 px, the first one at the height it says,
 * and moves them all as a scroll would.
 */
export function movableView(host: HTMLElement, tops: Record<string, number>) {
  let scrolled = 0
  const empty = Element.prototype.getBoundingClientRect
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    for (const [selector, top] of Object.entries(tops)) {
      const at = [...host.querySelectorAll(selector)].indexOf(this)
      if (at !== -1) return new DOMRect(0, top + at * 80 - scrolled, 390, 80)
    }
    return empty.call(this)
  })
  return {
    scrollTo(top: number) {
      scrolled = top
      window.dispatchEvent(new Event('scroll'))
    },
  }
}
