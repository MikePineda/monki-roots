import { asText } from '#domain/tree_import/untrusted_value'

/**
 * Whether a value can be the id of a person in an imported tree: a text that is
 * not empty and has no white space around it. An export document is read with
 * `asText`, which yields nothing else, so this asks whether that reading leaves
 * the value as it is. No import yields an id that begins with a space, and
 * whoever needs ids that no tree has may count on it.
 */
export function isImportedPersonId(value: unknown): value is string {
  return value !== null && asText(value) === value
}
