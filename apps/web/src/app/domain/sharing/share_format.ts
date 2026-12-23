/** The shape of the image: for a chat or a feed, or for a story that fills the phone. */
export const SHARE_FORMATS = ['post', 'story'] as const
export type ShareFormat = (typeof SHARE_FORMATS)[number]

export function isShareFormat(value: unknown): value is ShareFormat {
  return SHARE_FORMATS.includes(value as ShareFormat)
}
