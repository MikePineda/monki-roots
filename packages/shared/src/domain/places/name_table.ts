import { foldPlaceName } from './place_name_folding.ts'

/**
 * Names written by hand, by country. Each text is one place, its spellings
 * separated by `|`.
 */
export type NameTable = Readonly<Record<string, readonly string[]>>

/** Every spelling of a table, folded, with its country. A name may come twice. */
export function namesIn(table: NameTable): { name: string; countryCode: string }[] {
  return Object.entries(table).flatMap(([countryCode, places]) =>
    places.flatMap((spellings) =>
      spellings.split('|').map((spelling) => ({ name: foldPlaceName(spelling), countryCode }))
    )
  )
}
