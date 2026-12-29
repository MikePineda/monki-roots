/**
 * What a step of the tour can point at says its name in the page: `data-tour="album"`. Two
 * may have the same one, as the bar of a phone and the rail of a desktop do: the one that is
 * displayed counts. `null` while none is, or when it has no size.
 */
export function tourPiece(document: Document, name: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)].find((element) => {
      const { width, height } = element.getBoundingClientRect()
      return width > 0 && height > 0
    }) ?? null
  )
}
