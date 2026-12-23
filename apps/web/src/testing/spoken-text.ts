/** The texts inside an element with a space between them, as they are seen and read aloud. */
export function spokenText(element: Element | null | undefined): string {
  if (!element) return ''
  const texts: string[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) texts.push(walker.currentNode.textContent ?? '')
  return texts.join(' ').replace(/\s+/g, ' ').trim()
}
