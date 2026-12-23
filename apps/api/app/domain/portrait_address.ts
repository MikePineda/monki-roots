import { API_V1_PREFIX } from '@monkiroots/shared'

/** The slug is made of plain characters, so what does not decode is the person's id. */
const PORTRAIT = new RegExp(`^${API_V1_PREFIX}/trees/[a-z0-9-]+/portraits/[^/?#]+/?(?:[?#]|$)`)

/** Whether a raw address, which may not decode, asks for the portrait of a person. */
export function isPortraitAddress(url: string): boolean {
  return PORTRAIT.test(url)
}
