/**
 * Relatives do not know that the tree has a phrase: nothing that somebody who came by a link
 * may see says one.
 */
export const FORBIDDEN =
  /(?<!\p{L})(?:frases?|contraseñas?|claves?|llaves?|secret\p{L}*|c[oó]digos?|passphrases?|passwords?|phrases?|keys?|codes?)(?!\p{L})/iu

/** A part of a catalog. */
export interface Texts {
  [key: string]: string | Texts
}

export const textsOf = (texts: Texts): string[] =>
  Object.values(texts).flatMap((one) => (typeof one === 'string' ? [one] : textsOf(one)))
