import { treePath } from '../address/tree_path'

/** The page that a message may lead to: the cover, which asks for the passphrase. No person, no query. */
export function coverAddress(origin: string, slug: string): string {
  return `${origin}${treePath(slug)}`
}

/**
 * What goes beside the image. The address is part of the text, on its last line, and
 * never a field of its own: an app that gets a link may send it and drop the image.
 */
export function shareMessage(caption: string, address: string | null): string {
  return address === null ? caption : `${caption}\n${address}`
}
