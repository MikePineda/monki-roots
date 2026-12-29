/**
 * "Más opciones" holds what a page offers apart from what it shows, "Compartir" first, and
 * has it on the page only while it is open. This opens it when it is there and closed, so
 * that a test finds what the page offers. A page without the pill offers nothing.
 */
export function openMoreOptions(host: ParentNode = document): void {
  const pill = host.querySelector<HTMLElement>('[data-testid="moreOptions.open"]')
  if (pill?.getAttribute('aria-expanded') === 'false') pill.click()
}

/** Whatever the page offers under a test id, in "Más opciones" or outside it. */
export function offered(host: ParentNode, testId: string): HTMLElement | null {
  openMoreOptions(host)
  return host.querySelector<HTMLElement>(`[data-testid="${testId}"]`)
}

/** Every one of them. */
export function allOffered(host: ParentNode, testId: string): HTMLElement[] {
  openMoreOptions(host)
  return [...host.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)]
}
