/** The plane `scripts/build-world-map.mjs` draws the world on, in its units. */
const WIDTH = 8000
const HEIGHT = 4160
/** Half of the equator in Natural Earth 1, before it is enlarged. */
const HALF_EQUATOR = 0.8707 * Math.PI

/**
 * Where a point of the earth is on the map of `/geo/world.json`: Natural Earth 1, the
 * projection the file was made with. The spec compares it with the points of that file.
 */
export function projected(lat: number, lng: number): [x: number, y: number] {
  const [lambda, phi] = [(lng * Math.PI) / 180, (lat * Math.PI) / 180]
  const two = phi * phi
  const four = two * two
  const x =
    lambda *
    (0.8707 - 0.131979 * two + four * (-0.013791 + four * (0.003971 * two - 0.001529 * four)))
  const y =
    phi * (1.007226 + two * (0.015085 + four * (-0.044475 + 0.028874 * two - 0.005916 * four)))
  const scale = WIDTH / 2 / HALF_EQUATOR
  return [Math.round(WIDTH / 2 + x * scale), Math.round(HEIGHT / 2 - y * scale)]
}
