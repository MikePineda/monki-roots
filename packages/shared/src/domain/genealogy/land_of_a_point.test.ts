import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landOfPoint } from './land_of_a_point.ts'
import type { LateLand } from './land_of_a_point.ts'

type Point = [name: string, lat: number, lng: number]

const LANDS: Record<LateLand, Point[]> = {
  americas: [
    ...([
      ['the eastern tip of Brazil', -7.15, -34.79],
      ['Fernando de Noronha', -3.85, -32.42],
      ['Tierra del Fuego', -54.8, -68.3],
      ['the Falkland Islands', -51.7, -57.85],
      ['the Galápagos', -0.95, -90.97],
      ['Cayenne', 4.92, -52.31],
      ['Barbados', 13.1, -59.6],
      ['Cuba', 23.13, -82.38],
      ['Bermuda', 32.3, -64.78],
      ['Mexico City', 19.43, -99.13],
      ['Los Angeles', 34.05, -118.24],
      ['Vancouver Island', 49.65, -126.6],
      ['Cape Spear, Newfoundland', 47.52, -52.62],
      ['the north of Newfoundland', 51.6, -55.53],
      ['Labrador', 53.7, -57.0],
      ['Baffin Island', 63.75, -68.52],
      ['Ellesmere Island', 76.42, -82.9],
      ['Anchorage', 61.22, -149.9],
      ['Wales, Alaska', 65.61, -168.09],
      ['Saint Lawrence Island', 63.78, -171.74],
      ['Unalaska', 53.87, -166.54],
      ['Attu', 52.9, 172.9],
      ['Hawaii', 21.31, -157.86],
      ['Easter Island', -27.15, -109.43],
    ] satisfies Point[]),
  ],
  australia: [
    ['Tasmania', -42.88, 147.33],
    ['Perth', -31.95, 115.86],
    ['Byron Bay', -28.64, 153.64],
    ['Darwin', -12.46, 130.84],
    ['Cape York', -10.69, 142.53],
  ],
  new_zealand: [
    ['the North Island', -36.85, 174.76],
    ['East Cape', -37.69, 178.55],
    ['the South Island', -45.87, 170.5],
    ['Stewart Island', -46.9, 168.13],
    ['the Chatham Islands', -43.95, -176.56],
  ],
}

const ELSEWHERE: Point[] = [
  ['Flores, the westernmost of the Azores', 39.45, -31.27],
  ['Ponta Delgada, Azores', 37.74, -25.67],
  ['Madeira', 32.65, -16.91],
  ['El Hierro, Canary Islands', 27.74, -18.15],
  ['Santo Antão, Cape Verde', 17.07, -25.36],
  ['Praia, Cape Verde', 14.92, -23.51],
  ['Reykjavik', 64.15, -21.94],
  ['the western tip of Iceland', 65.5, -24.53],
  ['Cape Farewell, Greenland', 59.77, -43.9],
  ['Brattahlid, Greenland', 61.15, -45.51],
  ['Nuuk, Greenland', 64.18, -51.72],
  ['Sisimiut, Greenland', 66.94, -53.67],
  ['Upernavik, Greenland', 72.79, -56.15],
  ['Qaanaaq, Greenland', 77.47, -69.23],
  ['the western tip of Greenland', 78.2, -73.1],
  ['Ireland', 52.1, -10.45],
  ['Lisbon', 38.72, -9.14],
  ['Dakar', 14.7, -17.46],
  ['Saint Helena', -15.93, -5.72],
  ['Cape Town', -33.92, 18.42],
  ['Dezhnev, Siberia', 66.07, -169.66],
  ['Provideniya, Siberia', 64.42, -173.23],
  ['the Commander Islands', 55.2, 165.98],
  ['Tokyo', 35.68, 139.69],
  ['Kupang, Timor', -10.18, 123.6],
  ['Rote, Timor', -10.9, 122.85],
  ['Port Moresby', -9.44, 147.18],
  ['Daru, New Guinea', -9.08, 143.21],
  ['Tagula, New Guinea', -11.5, 153.5],
  ['New Caledonia', -22.27, 166.44],
  ['Fiji', -18.14, 178.44],
  ['Tonga', -21.14, -175.2],
  ['Tahiti', -17.55, -149.56],
  ['nowhere', 0, 0],
]

for (const [land, points] of Object.entries(LANDS)) {
  for (const [name, lat, lng] of points) {
    test(`test_a_point_in_${name}_is_in_${land}`, () => {
      assert.equal(landOfPoint({ lat, lng }), land)
    })
  }
}

for (const [name, lat, lng] of ELSEWHERE) {
  test(`test_a_point_in_${name}_is_in_no_late_land`, () => {
    assert.equal(landOfPoint({ lat, lng }), null)
  })
}
