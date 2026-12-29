/**
 * jsdom answers questions about its width, and has no tokens to ask them with: a component
 * is on a phone there. This makes the window as wide as a desktop, until what it gives back
 * is called.
 */
export function asDesktop(): () => void {
  const root = document.documentElement
  root.style.setProperty('--breakpoint-desktop', '64rem')
  const before = window.matchMedia
  // `installFakeCanvas` answers with the name of a token in place of its value.
  const asked = ['(min-width: 64rem)', '(min-width: --breakpoint-desktop)']
  window.matchMedia = ((media: string) => ({
    ...{ media, matches: asked.includes(media) },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  return () => {
    window.matchMedia = before
    root.style.removeProperty('--breakpoint-desktop')
  }
}
