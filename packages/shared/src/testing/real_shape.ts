import type { LifeEvent, Person, Place, TreeData } from '../domain/genealogy/tree_graph.ts'
import { SeededRandom } from './seeded_random.ts'

/** The counts of a large real import. Only the proportions are real: no text is. */
export const REAL_SHAPE = {
  personCount: 23_285,
  depth: 40,
  spineLength: 78,
  collapseRate: 0.3,
  siblingRate: 0.35,
  undatedRate: 0.12,
  placeCount: 12_407,
  placesWithoutCoordinatesRate: 1,
  titledRate: 0.26,
  occupationRate: 0.11,
  otherNameRate: 0.44,
} as const

/** Somebody counted the sources of this share of the persons and found some. */
const SOURCED_RATE = 0.476
const ABOUT_RATE = 0.1
const STANDARDISED_RATE = 0.85
/** An export lists few couples, and hardly ever their marriage. */
const COUPLE_RATE = 0.4
const MARRIAGE_RATE = 0.02

const ONSETS = ['z', 'qu', 'br', 'gl', 'v', 'kr', 't', 'f', 'm', 'sk', 'd', 'w', 'n', 'l', 'p', 'h']
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'y', 'ae', 'oo']
const CODAS = ['', 'n', 'x', 'l', 'rn', 'm', 'zz', 'th', 'r', 'sk']
const ENDINGS = ['worth', 'moor', 'ington', 'ablix', 'fizz', 'thorn', 'mouth', 'holm', 'well', 'by']
const TITLES = ['Duke', 'Duchess', 'Count', 'Marquis', 'Baron', 'Lord', 'Lady', 'Keeper of the Fog']
const TRADES = ['Cloud tamer', 'Moon polisher', 'Fog merchant', 'Spoon whisperer', 'Lamp poet']
const COUNTRIES = [
  ['España', 'ES'],
  ['England', 'GB'],
  ['France', 'FR'],
  ['México', 'MX'],
  ['Germany', 'DE'],
  ['Italy', 'IT'],
] as const
const MONTHS = [
  ...['January', 'February', 'March', 'April', 'May', 'June', 'July'],
  ...['August', 'September', 'October', 'November', 'December'],
]
const ID_SYMBOLS = '23456789BCDFGHJKLMNPQRSTVWXYZ'

/** The same relatives with ids, names, dates and places as varied as real ones. Deterministic. */
export function withRealShape(tree: TreeData, seed: number): TreeData {
  return new RealShape(new SeededRandom(seed + 2_000_003)).apply(tree)
}

class RealShape {
  readonly #random: SeededRandom
  readonly #givenNames: string[]
  readonly #surnames: string[]
  readonly #towns: string[]

  constructor(random: SeededRandom) {
    this.#random = random
    this.#givenNames = this.#list(2500, () => this.#word(1, 2))
    this.#surnames = this.#list(6000, () => this.#word(1, 2) + this.#oneOf(ENDINGS, 0.5))
    this.#towns = this.#list(5000, () => this.#word(1, 2) + this.#oneOf(ENDINGS, 0.6))
  }

  apply(tree: TreeData): TreeData {
    const ids = this.#personIds(tree.persons)
    const idOf = (id: string) => ids.get(id)!
    const places = this.#places(tree.places.length)
    const couples = tree.couples
      .filter(() => this.#random.chance(COUPLE_RATE))
      .map((couple) =>
        this.#random.chance(MARRIAGE_RATE) ? couple : { ...couple, marriage: null }
      )
    const events = [
      ...tree.persons.flatMap(({ birth, death }) => [birth, death]),
      ...couples.map(({ marriage }) => marriage),
    ]
    const nextPlace = this.#placePicker(
      places,
      events.filter((event) => event !== null && event.placeId !== null).length
    )
    const eventOf = (event: LifeEvent | null) => event && this.#event(event, nextPlace)
    return {
      name: tree.name,
      rootPersonId: idOf(tree.rootPersonId),
      persons: tree.persons.map((person) => this.#person(person, idOf(person.id), eventOf)),
      parentLinks: tree.parentLinks.map((link) => ({
        ...link,
        childId: idOf(link.childId),
        parentId: idOf(link.parentId),
      })),
      couples: couples.map(({ person1Id, person2Id, marriage }) => ({
        person1Id: idOf(person1Id),
        person2Id: idOf(person2Id),
        marriage: eventOf(marriage),
      })),
      places,
    }
  }

  #person(
    person: Person,
    id: string,
    eventOf: (event: LifeEvent | null) => LifeEvent | null
  ): Person {
    const random = this.#random
    const several = random.chance(0.35)
    const givenName = [this.#common(this.#givenNames), several && this.#common(this.#givenNames)]
      .filter(Boolean)
      .join(' ')
    const surname = random.chance(0.25)
      ? ''
      : [
          this.#common(this.#surnames),
          random.chance(0.3) && random.pick(['de ', 'y ', '']) + this.#common(this.#surnames),
        ]
          .filter(Boolean)
          .join(' ')
    const usual = `${givenName} ${surname}`.trim()
    return {
      ...person,
      id,
      givenName,
      surname,
      displayName: this.#displayName(usual),
      birth: eventOf(person.birth),
      death: eventOf(person.death),
      sourceCount: random.chance(SOURCED_RATE) ? Math.ceil(random.next() ** 3 * 30) || 1 : 0,
      titles: person.titles!.map(() => this.#title()),
      occupations: person.occupations!.map(() =>
        random.chance(0.6) ? random.pick(TRADES) : `${random.pick(TRADES)} of ${this.#town()}`
      ),
      otherNames: person.otherNames!.map(() => this.#otherName(givenName, surname)),
    }
  }

  /** Mostly the name parts as they are; else with a rank before or a byname after. */
  #displayName(usual: string): string {
    const random = this.#random
    if (random.chance(0.8)) return usual
    return random.chance(0.4)
      ? `${random.pick(TITLES)} ${usual}`
      : `${usual} ${random.pick(['of', 'de', 'the Vast,'])} ${this.#town()}`
  }

  #otherName(givenName: string, surname: string): string {
    const random = this.#random
    const given = random.chance(0.5) ? givenName : this.#common(this.#givenNames)
    const last = random.chance(0.5) && surname !== '' ? surname : this.#common(this.#surnames)
    return random.chance(0.3) ? `${given} ${last}, ${this.#title()}` : `${given} ${last}`
  }

  #title(): string {
    return `${this.#random.pick(TITLES)} of ${this.#town()}`
  }

  /** The importer lists a place when it first meets it, so every place is new once, in order. */
  #placePicker(places: readonly Place[], eventCount: number): () => string {
    let used = 0
    let left = eventCount
    return () => {
      const isNew = used === 0 || this.#random.chance((places.length - used) / left)
      left--
      if (isNew && used < places.length) return places[used++].id
      // Families stay where they are: half of the repeated places were named just before.
      const back = this.#random.chance(0.5) ? Math.min(used, 40) : used
      return places[used - 1 - Math.floor(this.#random.next() * back)].id
    }
  }

  #event(event: LifeEvent, nextPlace: () => string): LifeEvent {
    const { year } = event
    const placeId = event.placeId === null ? null : nextPlace()
    // The base tree already writes the old years in ways of their own.
    if (year === null || year < 100) return { ...event, placeId }
    const random = this.#random
    const digits = String(year).padStart(4, '0')
    if (random.chance(ABOUT_RATE)) {
      const word = random.pick(['about', 'about', 'abt', 'cerca de'])
      return { year, formal: `A+${digits}`, original: `${word} ${year}`, placeId }
    }
    if (random.chance(0.3)) return { year, formal: `+${digits}`, original: `${year}`, placeId }
    const month = random.between(1, 12)
    const day = random.between(1, 28)
    const name = MONTHS[month - 1]
    const [mm, dd] = [month, day].map((number) => String(number).padStart(2, '0'))
    const original = random.chance(0.6)
      ? `${day} ${name} ${year}`
      : random.pick([
          `${day} ${name.slice(0, 3)} ${year}`,
          `${dd} ${name.slice(0, 3)} ${year}`,
          `${name} ${day}, ${year}`,
          `${dd}/${mm}/${year}`,
          `${day} ${name} ${year}, a rainy ${random.pick(['day', 'night'])}`,
        ])
    return { year, formal: `+${digits}-${mm}-${dd}`, original, placeId }
  }

  /** As the importer makes them: the id of a typed place is made of its texts. */
  #places(count: number): Place[] {
    const random = this.#random
    const regions = COUNTRIES.map(([country, countryCode]) => ({
      ...{ country, countryCode },
      counties: this.#list(60, () => `${this.#word(1, 2)}, ${this.#word(2, 2)}`),
    }))
    const places = new Map<string, Place>()
    while (places.size < count) {
      const { country, countryCode, counties } = random.pick(regions)
      const [town, county] = [this.#town(), random.pick(counties)]
      const parish = random.chance(0.45) ? `${this.#word(1, 3)}, ` : ''
      const name = `${random.chance(0.1) ? 'of ' : ''}${parish}${town}, ${county}, ${country}`
      const standardName = random.chance(STANDARDISED_RATE)
        ? random.pick([
            ...[name, name, `${town}, ${county}, ${country}`],
            ...[`${town}, ${county.split(', ')[1]}, ${country}`, `${town} (${county}), ${country}`],
          ])
        : null
      const id =
        standardName === null ? `typed:${name}` : `standard:${JSON.stringify([name, standardName])}`
      const approximate = standardName === null && name.startsWith('of ')
      places.set(id, {
        ...{ id, name, standardName, lat: null, lng: null, countryCode },
        ...{ precision: 'locality', approximate },
      })
    }
    return [...places.values()]
  }

  #personIds(persons: readonly Person[]): Map<string, string> {
    const taken = new Set<string>()
    const ids = new Map<string, string>()
    for (const { id } of persons) {
      let made: string
      do made = `S-${Array.from({ length: 6 }, () => this.#random.pick([...ID_SYMBOLS])).join('')}`
      while (taken.has(made))
      taken.add(made)
      ids.set(id, made)
    }
    return ids
  }

  #town(): string {
    return this.#common(this.#towns)
  }

  /** The first of a list are far more frequent than the last. */
  #common(names: readonly string[]): string {
    return names[Math.floor(this.#random.next() ** 2.5 * names.length)]
  }

  #oneOf(values: readonly string[], probability: number): string {
    return this.#random.chance(probability) ? this.#random.pick(values) : ''
  }

  #word(min: number, max: number): string {
    const syllables = Array.from(
      { length: this.#random.between(min, max) + 1 },
      () =>
        this.#random.pick(ONSETS) +
        this.#random.pick(VOWELS) +
        (this.#random.chance(0.4) ? this.#random.pick(CODAS) : '')
    ).join('')
    return syllables[0].toUpperCase() + syllables.slice(1)
  }

  #list(length: number, make: () => string): string[] {
    return Array.from({ length }, make)
  }
}
