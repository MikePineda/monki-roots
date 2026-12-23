import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { projected } from './map_projection'
import type { WorldMap } from './world_map'

const world = JSON.parse(
  readFileSync(join(process.cwd(), 'public/geo/world.json'), 'utf8')
) as WorldMap
const point = (code: string) => world.countries.find((country) => country.code === code)!.point

describe('projected', () => {
  it('test_the_edges_of_the_world_are_those_of_the_file', () => {
    expect([projected(0, 0), projected(0, 180), projected(0, -180)]).toEqual([
      ...[
        [world.width / 2, world.height / 2],
        [world.width, world.height / 2],
        [0, world.height / 2],
      ],
    ])
    expect([projected(90, 0)[1], projected(-90, 0)[1]]).toEqual([0, world.height])
  })

  it.each<[string, number, number]>([
    // The points of `country_points.ts`, which the script projected with d3-geo.
    ['AQ', -79.8, 35.9],
    ['AU', -24.1, 134],
    ['BE', 50.8, 4.8],
    ['BI', -3.3, 29.9],
    ['CA', 60.3, -101.9],
    ['CK', -21.2, -159.8],
    ['CL', -38.2, -72.3],
  ])('test_a_point_falls_where_the_file_has_it: %s', (code, lat, lng) => {
    const [x, y] = projected(lat, lng)
    expect(Math.abs(x - point(code)[0]), 'x').toBeLessThanOrEqual(1)
    expect(Math.abs(y - point(code)[1]), 'y').toBeLessThanOrEqual(1)
  })
})
