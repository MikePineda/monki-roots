/** What fits in the name of a ustar entry (100 bytes) next to `.webp`. */
export const MAX_PORTRAIT_ID_BYTES = 95

// eslint-disable-next-line no-control-regex
const NOT_IN_A_FILE_NAME = /[\u0000-\u001f\u007f-\u009f/\\]|\.\./

/**
 * Whether a person with this id can have a portrait. The import takes any text
 * without spaces around it as an id. This is the same rule, without what a file
 * name must not hold.
 */
export function isPortraitPersonId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value !== '' &&
    value.trim() === value &&
    !value.startsWith('.') &&
    !NOT_IN_A_FILE_NAME.test(value) &&
    new TextEncoder().encode(value).length <= MAX_PORTRAIT_ID_BYTES
  )
}
