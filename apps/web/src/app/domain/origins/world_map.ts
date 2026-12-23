/** The file of `scripts/build-world-map.mjs`: the world, already projected on a plane. */
export interface WorldMap {
  width: number
  height: number
  /** SVG paths, as all of them: the edge of the world, its meridians and parallels, land without a code. */
  outline: string
  graticule: string
  land: string
  countries: WorldCountry[]
}

export interface WorldCountry {
  /** ISO 3166-1 alpha-2. */
  code: string
  /** Where the map would write its name. */
  point: [x: number, y: number]
  /** Of its main land: left, top, right, bottom. Missing with `path`. */
  box?: [left: number, top: number, right: number, bottom: number]
  /** Missing for a country too small for this map. */
  path?: string
}
