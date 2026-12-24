import { refusedCorrections } from '#domain/place_corrections/corrections_refusal'
import { parsePlaceCorrections } from '#domain/place_corrections/parse_place_corrections'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'
import { refuseRepeatedKeys } from '#domain/place_corrections/repeated_key'
import { parseJsonBytes } from '#domain/tree_import/parse_json_bytes'

/** The corrections in the bytes of the file of the owner, all or nothing. */
export function readPlaceCorrections(bytes: Uint8Array): PlaceCorrection[] {
  const text = decode(bytes)
  const file = parseJsonBytes(bytes)
  refuseRepeatedKeys(text)
  return parsePlaceCorrections(file)
}

/** Strict, where the reader of a tree puts a mark in place of what it cannot read. */
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw refusedCorrections('it is not UTF-8 text')
  }
}
