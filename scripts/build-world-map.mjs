#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-only
//
// Builds the world the origins map draws (apps/web/public/geo/world.json) from
// Natural Earth 1:50m, as the `world-atlas` package has it:
//
//   1. simplify: a point that changes less than about 3 square units goes;
//   2. project with Natural Earth 1 onto a plane WIDTH units wide. The map only
//      moves and enlarges that plane, so the app needs no projection code;
//   3. round to whole units and write each country as one SVG path;
//   4. name countries by their ISO letters, and give every one of them a point,
//      also those too small to have a shape.
//
// The output is committed: run `node scripts/build-world-map.mjs` after changing
// this file, the version of a package or the tables of domain/places.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoCentroid, geoDistance, geoGraticule, geoNaturalEarth1, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import { presimplify, simplify, sphericalTriangleArea } from 'topojson-simplify'
import { COUNTRY_CODE_BY_NUMBER } from '../packages/shared/src/domain/places/country_numbers.ts'
import { COUNTRY_POINTS } from '../packages/shared/src/domain/places/country_points.ts'

export const WORLD_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '../apps/web/public/geo/world.json'
)

/** Enlarged twenty times on a phone, one unit is one pixel. */
const WIDTH = 8000
const LEAST_AREA = 3

/**
 * Land that Natural Earth joins to another country, or to none, and ISO 3166 lists
 * by itself: its code, whose shape has it, and how many degrees around its point.
 */
const APART = [
  ['GF', '250', 5],
  ['GP', '250', 0.8],
  ['MQ', '250', 0.6],
  ['RE', '250', 1],
  ['YT', '250', 1],
  ['SJ', '578', 12],
  ['BQ', '528', 2],
  ['CC', undefined, 2],
  ['CX', undefined, 2],
]

/** The shapes of each country, as lists of rings. Land without a code goes under `null`. */
function shapesByCode() {
  const atlas = createRequire(import.meta.url)('world-atlas/countries-50m.json')
  const squareUnits = (4 * Math.PI) / (WIDTH * WIDTH * 0.4)
  const world = simplify(presimplify(atlas, sphericalTriangleArea), LEAST_AREA * squareUnits)
  const shapes = new Map([[null, []]])
  for (const { id, geometry } of feature(world, world.objects.countries).features) {
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    for (const polygon of polygons) {
      const code = apartFrom(id, polygon) ?? COUNTRY_CODE_BY_NUMBER.get(id) ?? null
      shapes.set(code, [...(shapes.get(code) ?? []), polygon])
    }
  }
  return shapes
}

function apartFrom(id, polygon) {
  const middle = geoCentroid({ type: 'Polygon', coordinates: polygon })
  return APART.find(
    ([code, owner, degrees]) =>
      owner === id && geoDistance(middle, lngLat(code)) < (degrees * Math.PI) / 180
  )?.[0]
}

function lngLat(code) {
  const { latitude, longitude } = COUNTRY_POINTS.get(code)
  return [longitude, latitude]
}

/** `M0,0L10,0L10,5Z` as `M0 0l10 0 0 5z`: whole units, each point from the one before. */
function compact(path, isClosed = true) {
  return path
    .split('M')
    .slice(1)
    .map((ring) => {
      const [[startX, startY], ...points] = ring
        .replace('Z', '')
        .split('L')
        .map((point) => point.split(',').map(Number))
      let [x, y] = [startX, startY]
      const steps = []
      for (const [nextX, nextY] of points) {
        if (nextX === x && nextY === y) continue
        steps.push(`${nextX - x} ${nextY - y}`)
        ;[x, y] = [nextX, nextY]
      }
      const least = isClosed ? 2 : 1
      return steps.length < least
        ? ''
        : `M${startX} ${startY}l${steps.join(' ')}${isClosed ? 'z' : ''}`.replaceAll(' -', '-')
    })
    .join('')
}

/** Left, top, right and bottom of each ring of a compact path. */
function boxesOf(outline) {
  return outline
    .split('M')
    .slice(1)
    .map((ring) => {
      const [first, second, ...steps] = ring.match(/-?\d+/g).map(Number)
      let [x, y] = [first, second]
      const box = [x, y, x, y]
      for (let at = 0; at < steps.length; at += 2) {
        x += steps[at]
        y += steps[at + 1]
        box[0] = Math.min(box[0], x)
        box[1] = Math.min(box[1], y)
        box[2] = Math.max(box[2], x)
        box[3] = Math.max(box[3], y)
      }
      return box
    })
}

function areaOf([left, top, right, bottom]) {
  return (right - left) * (bottom - top)
}

export function buildWorld() {
  const sphere = { type: 'Sphere' }
  const projection = geoNaturalEarth1().fitWidth(WIDTH, sphere)
  const path = geoPath(projection).digits(0)
  const drawn = (polygons) => compact(path({ type: 'MultiPolygon', coordinates: polygons }) ?? '')
  const rounded = (point) => point.map(Math.round)
  const shapes = shapesByCode()

  /**
   * Around the largest shape that has the point of the country, else the largest
   * one: France without its islands, Russia without the tip past the date line.
   */
  const mainBox = (code, outline) => {
    const [x, y] = projection(lngLat(code))
    const isAround = ([left, top, right, bottom]) =>
      left <= x && x <= right && top <= y && y <= bottom
    const boxes = boxesOf(outline).sort((a, b) => areaOf(b) - areaOf(a))
    return boxes.find(isAround) ?? boxes[0]
  }

  const countries = [...COUNTRY_POINTS.keys()].map((code) => {
    const polygons = shapes.get(code) ?? []
    const outline = drawn(polygons)
    return {
      code,
      point: rounded(projection(lngLat(code))),
      // Without a shape the map draws a mark on the point.
      ...(outline !== '' && { box: mainBox(code, outline), path: outline }),
    }
  })
  return {
    width: WIDTH,
    height: Math.round(path.bounds(sphere)[1][1]),
    outline: compact(path(sphere)),
    graticule: compact(path(geoGraticule().step([20, 20])()), false),
    land: drawn(shapes.get(null)),
    countries,
  }
}

/** One country a line, so that a change can be read. */
export function worldFile() {
  const { countries, ...rest } = buildWorld()
  const lines = countries.map((country) => JSON.stringify(country)).join(',\n')
  return `${JSON.stringify(rest).slice(0, -1)},"countries":[\n${lines}\n]}\n`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = worldFile()
  mkdirSync(dirname(WORLD_FILE), { recursive: true })
  writeFileSync(WORLD_FILE, file)
  console.log(`world map: ${Buffer.byteLength(file)} bytes`)
}
