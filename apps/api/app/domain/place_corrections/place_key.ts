/**
 * One key for the pair of texts that a correction names. Text and not an id, which a new
 * export may change, and compared exactly: another spelling is another place.
 */
export function placeKey(place: string, standard: string | null): string {
  return JSON.stringify([place, standard])
}
