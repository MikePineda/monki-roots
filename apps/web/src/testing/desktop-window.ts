/**
 * jsdom answers questions about its width, and has no tokens to ask them with: a component
 * is on a phone there. This makes the window as wide as a desktop, until what it gives back
 * is called. `rail: 'wide'` is one of 1280px or more.
 */
export function asDesktop({ rail = 'narrow' }: { rail?: 'narrow' | 'wide' } = {}): () => void {
  const root = document.documentElement
  root.style.setProperty('--breakpoint-desktop', '64rem')
  root.style.setProperty('--breakpoint-wide', '80rem')
  const before = window.matchMedia
  // `installFakeCanvas` answers with the name of a token in place of its value.
  const asked = ['64rem', '--breakpoint-desktop']
  if (rail === 'wide') asked.push('80rem', '--breakpoint-wide')
  window.matchMedia = ((media: string) => ({
    ...{ media, matches: asked.some((from) => media === `(min-width: ${from})`) },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  return () => {
    window.matchMedia = before
    root.style.removeProperty('--breakpoint-desktop')
    root.style.removeProperty('--breakpoint-wide')
  }
}
