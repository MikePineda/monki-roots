import type { AppSource } from './app-sources'
import {
  BY_ANY_NAME,
  DISGUISED,
  HELD_BY_A_COMPONENT,
  lifeEventViolations,
  readOf,
} from './life-event-rules'

const GIVEN = `
import { Component } from '@angular/core'
import type { LifeEvent, Person, TreeGraph, CompactSnapshot } from '@monkiroots/shared'
declare const person: Person
declare const graph: TreeGraph
declare const wire: CompactSnapshot
declare const key: string
interface Dated { year: number | null }
declare function yearIn(event: Dated | null): number | null
`

/** Ways to a year that do not say `birth.year`. The first four are those of the review. */
const CAUGHT: [string, string, string][] = [
  ['an alias', 'const b = person.birth; b?.year', readOf('year')],
  ['a renamed event', 'const { birth: b } = person; b?.year', readOf('year')],
  ['an assignment pattern', 'let year: number | null; ({ year } = person.birth!)', readOf('year')],
  ['a function with a wider parameter', 'yearIn(person.birth)', DISGUISED],
  ['a function that takes events', 'const f = (e: LifeEvent) => e.year', readOf('year')],
  ['a pattern in a parameter', 'const f = ({ birth }: Person) => birth?.year', readOf('year')],
  [
    'a nested assignment pattern',
    'let y; ({ birth: { year: y } } = person as Person & { birth: LifeEvent })',
    readOf('year'),
  ],
  [
    'a loop with a pattern',
    'let year; for ({ year } of [person.birth!]) void year',
    readOf('year'),
  ],
  ['a list', 'graph.persons.map((p) => p.death).map((e) => e?.year)', readOf('year')],
  ['a copy', 'const c = { ...person.birth! }; c.year', readOf('year')],
  [
    'what is left of a pattern',
    'const { formal: _, ...rest } = person.birth!; rest.year',
    readOf('year'),
  ],
  [
    'a part of the type',
    "const b: Pick<LifeEvent, 'year'> = person.birth!; b.year",
    readOf('year'),
  ],
  ['an indexed key', "const k = 'year'; person.birth![k]", readOf('year')],
  ['any key', 'person.birth![key as keyof LifeEvent]', readOf('year')],
  ['a computed name', "const { ['year']: y } = person.birth!", readOf('year')],
  ['the text of a date', 'person.birth?.formal', readOf('formal')],
  ['the date as written', 'person.death?.original', readOf('original')],
  ['the encoded years', 'wire.events.year', readOf('year')],
  ['a variable of a wider type', 'const d: Dated | null = person.birth', DISGUISED],
  ['a returned value', 'const f = (): Dated | null => person.birth', DISGUISED],
  ['a cast', '(person.birth as Dated).year', DISGUISED],
  ['a cast to any', '(person.birth as any).year', DISGUISED],
  ['a wider person', 'const p: { birth: Dated | null } = person', DISGUISED],
  ['a wider list', 'const l: { birth: Dated | null }[] = [...graph.persons]', DISGUISED],
  [
    'a wider map',
    'const m: Iterable<[string, Dated]> = new Map([["a", person.birth!]])',
    DISGUISED,
  ],
  ['a wider callback', '[person.birth].map(yearIn)', DISGUISED],
  ['a bound', 'const f = <T extends Dated>(e: T) => e.year; f(person.birth!)', DISGUISED],
  ['the values of an event', 'Object.values(person.birth!)', DISGUISED],
  ['an event as text', 'JSON.stringify(person.birth)', DISGUISED],
  ['reflection', "Reflect.get(person.birth!, 'year')", DISGUISED],
  [
    'a wider method of an object',
    'const r: { read(e: LifeEvent): unknown } = { read(e: Dated) { return e.year } }',
    DISGUISED,
  ],
  [
    'a wider method of a class',
    'interface R { read(e: LifeEvent): unknown }\nclass C implements R { read(e: Dated) { return e.year } }',
    DISGUISED,
  ],
  [
    'a function of the core by a computed name',
    "const core = await import('@monkiroots/shared'); core[key as keyof typeof core]",
    BY_ANY_NAME,
  ],
  [
    'a template',
    "@Component({ template: '{{ person.birth?.year }}' }) class Probe { person = person }",
    HELD_BY_A_COMPONENT,
  ],
]

const ACCEPTED = [
  'const b = person.birth; b?.placeId',
  'const { birth, ...rest } = person; graph.placesById.get(birth?.placeId ?? "")',
  'const f = (e: LifeEvent | null) => e !== null; f(person.birth)',
  'const by = new Map([["a", person]]); Array.from(by, ([id, { birth }]) => ({ id, birth }))',
  'const d: Dated = { year: 1900 }; d.year; yearIn(d)',
]

const IN_ONE_PLACE = 'const b = person.birth; b?.year; b?.formal; yearIn(b)'

describe('the rule of the year of an event', () => {
  let found: Map<string, string[]>

  // One program for all: the compiler reads the core and the browser's types once.
  beforeAll(() => {
    const probe = (path: string, text: string): AppSource => ({ path, text: `${GIVEN}${text}` })
    found = lifeEventViolations([
      ...CAUGHT.map(([, text], at) => probe(`domain/caught_${at}.ts`, text)),
      ...ACCEPTED.map((text, at) => probe(`domain/accepted_${at}.ts`, text)),
      probe('domain/tree/person_year.ts', IN_ONE_PLACE),
    ])
  }, 120_000)

  it.each(CAUGHT.map((row, at) => [...row, at] as const))(
    'test_the_year_rule_follows: %s',
    (_name, _text, violation, at) => {
      expect(found.get(`domain/caught_${at}.ts`)).toContain(violation)
    }
  )

  it.each(ACCEPTED.map((text, at) => [text, at] as const))(
    'test_the_year_rule_accepts: %s',
    (_text, at) => {
      expect(found.get(`domain/accepted_${at}.ts`)).toEqual([])
    }
  )

  it('test_the_one_place_may_read_the_year', () => {
    expect(found.get('domain/tree/person_year.ts')).toEqual([])
  })
})
