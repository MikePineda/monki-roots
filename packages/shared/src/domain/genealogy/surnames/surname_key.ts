import { foldText } from '../folded_text.ts'

/** They join or part the letters around them and have no shape of their own. */
const JOINERS = /[\u200C\u200D]/g

/** A surname, or a part of one, as it is compared: two that look the same have the same key. */
export function surnameKey(shown: string): string {
  return foldText(shown.replace(JOINERS, ''))
}
