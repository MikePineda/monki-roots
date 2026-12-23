import type {
  Couple,
  Gender,
  LifeEvent,
  ParentLink,
  Person,
  Place,
  TreeData,
} from '../domain/genealogy/tree_graph.ts'
import { withPlaceOutOfItsTime } from './place_out_of_its_time.ts'
import { REAL_SHAPE, withRealShape } from './real_shape.ts'
import { SeededRandom } from './seeded_random.ts'
import { withTwoSurnames } from './two_surnames.ts'

export interface SyntheticTreeOptions {
  /** Same seed and options, same tree. Default 1. */
  seed?: number
  /** Exact number of persons. Default 300. */
  personCount?: number
  /** Generations of the wide part of the tree. Fewer when the persons run out. Default 10. */
  depth?: number
  /** Share of parent positions (0 to 1) filled with somebody already in the tree. Above 0.5 the tree gets narrow. Default 0.1. */
  collapseRate?: number
  /** Generations of one single line above the wide part, counted from the root. 0 for none. Default 0. */
  spineLength?: number
  /** Impossible links that make somebody their own ancestor. Default 0. */
  cycles?: number
  /** Share of deceased persons without any date. Default 0.1. */
  undatedRate?: number
  /** Share of ancestors with a second, not preferred, set of parents. Default 0.05. */
  alternateParentsRate?: number
  /** How many generations, from the root's up, are living. Default 2. */
  livingGenerations?: number
  /** Share of the persons who are brothers and sisters of the root and of ancestors. More when `depth` generations cannot hold everybody else. Default 0.1. */
  siblingRate?: number
  /** Default 20. */
  placeCount?: number
  /** Share of places without coordinates. Default 0.25. */
  placesWithoutCoordinatesRate?: number
  /** Birth year of the root. Default 2000. */
  rootBirthYear?: number
  /** Share of the persons with a title of nobility, living ones included. Default 0. */
  titledRate?: number
  /** Share of the persons with an occupation. Default 0. */
  occupationRate?: number
  /** Share of the persons with one to three more names. Default 0. */
  otherNameRate?: number
  /**
   * Proportions and texts like those of a large real import: random ids, long
   * derived place ids, names and dates written in many ways. Other options still
   * win over its defaults (`REAL_SHAPE`). Default false.
   */
  realShape?: boolean
  /**
   * Surnames in the Hispanic tradition, with particles, spelling variants,
   * toponyms and ancestors without any (`withTwoSurnames`). Default false.
   */
  twoSurnames?: boolean
  /**
   * One ancestor born around the year 500 in a kingdom that the standardised text and
   * the coordinates take for a town of Brazil (`withPlaceOutOfItsTime`). Default false.
   */
  placeOutOfItsTime?: boolean
}

const DEFAULTS: Required<SyntheticTreeOptions> = {
  seed: 1,
  personCount: 300,
  depth: 10,
  collapseRate: 0.1,
  spineLength: 0,
  cycles: 0,
  undatedRate: 0.1,
  alternateParentsRate: 0.05,
  livingGenerations: 2,
  siblingRate: 0.1,
  placeCount: 20,
  placesWithoutCoordinatesRate: 0.25,
  rootBirthYear: 2000,
  titledRate: 0,
  occupationRate: 0,
  otherNameRate: 0,
  realShape: false,
  twoSurnames: false,
  placeOutOfItsTime: false,
}

const YEARS_PER_GENERATION = 28
/** Share of children who wait one generation for a parent, so that lines of different length meet. */
const LATE_PARENT_RATE = 0.05

// Invented on purpose: nobody should find a relative here.
const MALE_NAMES = [
  'Zorvan',
  'Quimbo',
  'Brundel',
  'Tavrik',
  'Ombrax',
  'Feldrin',
  'Yortu',
  'Krellan',
]
const FEMALE_NAMES = [
  'Zelpha',
  'Quorina',
  'Brisella',
  'Tavrine',
  'Ombria',
  'Feldora',
  'Yolzi',
  'Krellia',
]
const SURNAMES = [
  'Glimworth',
  'Tarnablix',
  'Ombravel',
  'Fizzlemoor',
  'Quandrel',
  'Vexlantis',
  'Morplington',
  'Zandrobar',
  'Wobblethorn',
  'Skrindle',
]
const PLACE_NAMES = [
  'Port Glimmer',
  'Quarzelia',
  'Lower Fizz',
  'Tarn Hollow',
  'Vexmouth',
  'Zandria',
]
const TITLES = ['Duke', 'Duchess', 'Count', 'Marquis', 'Baron', 'Keeper of the Fog', 'Lord']
const OCCUPATIONS = ['Cloud tamer', 'Moon polisher', 'Fog merchant', 'Spoon whisperer', 'Lamp poet']
/** ISO 3166 codes reserved for private use. */
const COUNTRY_CODES = ['XA', 'XB', 'XC', 'XD']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

interface Parents {
  father: Person | null
  mother: Person | null
}

/** A made-up tree with every difficulty real ones have. Deterministic. */
export function syntheticTree(options: SyntheticTreeOptions = {}): TreeData {
  const plain = plainTree(options)
  const tree =
    options.twoSurnames === true ? withTwoSurnames(plain, options.seed ?? DEFAULTS.seed) : plain
  return options.placeOutOfItsTime === true ? withPlaceOutOfItsTime(tree) : tree
}

function plainTree(options: SyntheticTreeOptions): TreeData {
  if (options.realShape !== true) {
    return new SyntheticTreeBuilder({ ...DEFAULTS, ...options }).build()
  }
  const shaped = { ...DEFAULTS, ...REAL_SHAPE, ...options }
  return withRealShape(new SyntheticTreeBuilder(shaped).build(), shaped.seed)
}

class SyntheticTreeBuilder {
  readonly #options: Required<SyntheticTreeOptions>
  readonly #random: SeededRandom
  /** A sequence of its own, so that the rates below leave the rest of the tree as it is. */
  readonly #detailsRandom: SeededRandom
  readonly #persons: Person[] = []
  readonly #generationOf = new Map<string, number>()
  readonly #parentsOf = new Map<string, Parents>()
  readonly #alternates: ParentLink[] = []
  readonly #impossible: ParentLink[] = []
  readonly #layers: Person[][] = []
  readonly #places: Place[]

  constructor(options: Required<SyntheticTreeOptions>) {
    if (options.personCount < 1) throw new RangeError('A tree needs at least one person')
    this.#options = options
    this.#random = new SeededRandom(options.seed)
    this.#detailsRandom = new SeededRandom(options.seed + 1_000_003)
    this.#places = this.#makePlaces()
  }

  build(): TreeData {
    const { personCount, depth, spineLength, siblingRate } = this.#options
    const spine = Math.min(Math.max(0, spineLength - depth), personCount - 1)
    const siblings = Math.floor((personCount - spine) * siblingRate)
    const root = this.#addPerson(0, this.#random.chance(0.5) ? 'male' : 'female', null)
    this.#layers.push([root])

    this.#growLayers(personCount - spine - siblings)
    this.#growSpine(spine)
    this.#addAlternateParents()
    this.#addSiblings(personCount - this.#persons.length)
    this.#addCycles()

    return {
      name: 'Synthetic tree',
      rootPersonId: root.id,
      persons: this.#persons,
      parentLinks: this.#parentLinks(),
      couples: this.#couples(),
      places: this.#places,
    }
  }

  /** Fills one generation after the other until `target` persons exist. */
  #growLayers(target: number): void {
    const { depth, collapseRate } = this.#options
    let children = [...this.#layers[0]]
    for (let generation = 1; generation <= depth; generation++) {
      const available = target - this.#persons.length
      if (available <= 0) return
      const width = Math.max(1, Math.ceil(available / (depth - generation + 1)))
      const layer: Person[] = []
      const pools = { father: [] as Person[], mother: [] as Person[] }
      const late: Person[] = []
      for (const [position, child] of children.entries()) {
        const parents = this.#parentsOf.get(child.id)!
        for (const role of ['father', 'mother'] as const) {
          if (parents[role] !== null) continue
          const pool = pools[role]
          const isFull = layer.length >= width || layer.length >= available
          // The first position is always filled with somebody new: the line goes on.
          if (position > 0 && !isFull && this.#random.chance(LATE_PARENT_RATE)) {
            if (!late.includes(child)) late.push(child)
          } else if (
            pool.length > 0 &&
            collapseRate > 0 &&
            (isFull || this.#random.chance(collapseRate))
          ) {
            parents[role] = this.#random.pick(pool)
          } else if (!isFull) {
            const surname = role === 'father' ? child.surname : null
            const parent = this.#addPerson(
              generation,
              role === 'father' ? 'male' : 'female',
              surname
            )
            parents[role] = parent
            pool.push(parent)
            layer.push(parent)
          }
        }
      }
      this.#layers.push(layer)
      children = [...layer, ...late]
    }
  }

  /** One single line, a father or a mother at a time, above the last generation. */
  #growSpine(length: number): void {
    let child = this.#layers[this.#layers.length - 1][0]
    for (let step = 0; step < length; step++) {
      const role = this.#random.chance(0.7) ? 'father' : 'mother'
      const generation = this.#layers.length
      const surname = role === 'father' ? child.surname : null
      const parent = this.#addPerson(generation, role === 'father' ? 'male' : 'female', surname)
      this.#parentsOf.get(child.id)![role] = parent
      this.#layers.push([parent])
      child = parent
    }
  }

  /** The second set comes from an older generation, so it cannot close a cycle. */
  #addAlternateParents(): void {
    for (const [generation, layer] of this.#layers.entries()) {
      const above = this.#layers[generation + 1] ?? []
      const fathers = above.filter(({ gender }) => gender === 'male')
      const mothers = above.filter(({ gender }) => gender === 'female')
      for (const child of layer) {
        if (!this.#random.chance(this.#options.alternateParentsRate)) continue
        const preferred = this.#parentsOf.get(child.id)!
        for (const [role, pool] of [
          ['father', fathers],
          ['mother', mothers],
        ] as const) {
          if (pool.length === 0) continue
          const parent = this.#random.pick(pool)
          if (parent === preferred[role]) continue
          this.#alternates.push({
            childId: child.id,
            parentId: parent.id,
            role,
            lineage: 'adoptive',
            preferred: false,
          })
        }
      }
    }
  }

  #addSiblings(count: number): void {
    const candidates = this.#persons.filter(({ id }) => {
      const { father, mother } = this.#parentsOf.get(id)!
      return father !== null || mother !== null
    })
    for (let added = 0; added < count; added++) {
      const sibling = candidates.length > 0 ? this.#random.pick(candidates) : null
      const gender = this.#random.chance(0.5) ? 'male' : 'female'
      const generation = sibling ? this.#generationOf.get(sibling.id)! : 0
      const person = this.#addPerson(generation, gender, sibling?.surname ?? null)
      if (sibling) this.#parentsOf.set(person.id, { ...this.#parentsOf.get(sibling.id)! })
    }
  }

  /** Gives an ancestor whose parent is unknown one of their own descendants as a parent. */
  #addCycles(): void {
    const { cycles } = this.#options
    if (cycles === 0) return
    const childOf = new Map<string, Person>()
    for (const layer of this.#layers) {
      for (const person of layer) {
        const { father, mother } = this.#parentsOf.get(person.id)!
        for (const parent of [father, mother]) {
          if (parent !== null && !childOf.has(parent.id)) childOf.set(parent.id, person)
        }
      }
    }
    const taken = new Set<string>()
    for (const person of this.#layers.flat().reverse()) {
      if (this.#impossible.length === cycles) return
      const { father, mother } = this.#parentsOf.get(person.id)!
      const wanted = this.#random.between(1, 4)
      let descendant: Person | null = null
      let below = childOf.get(person.id)
      for (let steps = 1; below !== undefined; steps++) {
        const hasRoom = below.gender === 'male' ? father === null : mother === null
        // The root stays out of it: nobody imports a tree rooted in a loop.
        if (hasRoom && !taken.has(below.id) && below !== this.#persons[0]) {
          descendant = below
          if (steps >= wanted) break
        }
        below = childOf.get(below.id)
      }
      if (descendant === null) continue
      taken.add(descendant.id)
      this.#impossible.push({
        childId: person.id,
        parentId: descendant.id,
        role: descendant.gender === 'male' ? 'father' : 'mother',
        lineage: 'unknown',
        preferred: true,
      })
    }
    if (this.#impossible.length < cycles) {
      throw new RangeError('The tree is too small for that many cycles')
    }
  }

  #parentLinks(): ParentLink[] {
    const links: ParentLink[] = []
    for (const { id } of this.#persons) {
      const parents = this.#parentsOf.get(id)!
      for (const role of ['father', 'mother'] as const) {
        const parent = parents[role]
        if (parent === null) continue
        links.push({
          childId: id,
          parentId: parent.id,
          role,
          lineage: 'biological',
          preferred: true,
        })
      }
    }
    return [...links, ...this.#impossible, ...this.#alternates]
  }

  #couples(): Couple[] {
    const couples = new Map<string, Couple>()
    for (const { id } of this.#persons) {
      const { father, mother } = this.#parentsOf.get(id)!
      if (father === null || mother === null) continue
      const key = `${father.id} ${mother.id}`
      if (couples.has(key)) continue
      const birthYear = this.#birthYear(this.#generationOf.get(id)!)
      const isDated = !this.#random.chance(this.#options.undatedRate)
      couples.set(key, {
        person1Id: father.id,
        person2Id: mother.id,
        marriage: isDated ? this.#event(birthYear - 2, 0) : null,
      })
    }
    return [...couples.values()]
  }

  #addPerson(generation: number, gender: Gender, surname: string | null): Person {
    const { livingGenerations, undatedRate } = this.#options
    const random = this.#random
    const givenName = random.pick(gender === 'male' ? MALE_NAMES : FEMALE_NAMES)
    const lastName = surname ?? random.pick(SURNAMES)
    const living = generation < livingGenerations
    const isDated = living || !random.chance(undatedRate)
    const birth = this.#birthYear(generation) + random.between(-3, 3)
    const person: Person = {
      id: `S${String(this.#persons.length + 1).padStart(6, '0')}`,
      givenName,
      surname: lastName,
      displayName: `${givenName} ${lastName}`,
      gender,
      living,
      birth: isDated ? this.#event(birth, 0.8) : null,
      death: isDated && !living ? this.#event(birth + random.between(40, 85), 0.5) : null,
      sourceCount: random.chance(0.2) ? null : random.between(0, 6),
      ...this.#details(gender),
    }
    this.#persons.push(person)
    this.#generationOf.set(person.id, generation)
    this.#parentsOf.set(person.id, { father: null, mother: null })
    return person
  }

  #details(gender: Gender): Required<Pick<Person, 'titles' | 'occupations' | 'otherNames'>> {
    const { titledRate, occupationRate, otherNameRate } = this.#options
    const random = this.#detailsRandom
    const givenNames = gender === 'male' ? MALE_NAMES : FEMALE_NAMES
    // Hardly any repeats, as in a real tree: texts that repeat are sent once.
    const place = () => `${random.pick(PLACE_NAMES)} ${random.between(1, 999)}`
    const title = () => `${random.pick(TITLES)} of ${place()}`
    // Real ones are often long: a second title, or the title within the name.
    const name = () => {
      const names = `${random.pick(givenNames)} ${random.pick(givenNames)} ${random.pick(SURNAMES)}`
      return random.chance(0.5) ? `${names} of ${place()}` : `${names}, ${title()}`
    }
    return {
      titles: random.chance(titledRate)
        ? [random.chance(0.5) ? title() : `${title()}, ${title()}`]
        : [],
      occupations: random.chance(occupationRate) ? [random.pick(OCCUPATIONS)] : [],
      otherNames: random.chance(otherNameRate)
        ? Array.from({ length: random.between(1, 3) }, name)
        : [],
    }
  }

  /** On a scale that has a year 0; `#event` turns it into a calendar year. */
  #birthYear(generation: number): number {
    return this.#options.rootBirthYear - generation * YEARS_PER_GENERATION
  }

  #event(scaleYear: number, exactRate: number): LifeEvent {
    const year = scaleYear > 0 ? scaleYear : scaleYear - 1
    const digits = String(Math.abs(year)).padStart(4, '0')
    const placeId =
      this.#places.length > 0 && this.#random.chance(0.8)
        ? this.#random.pick(this.#places).id
        : null
    if (year < 0) return { year, formal: `-${digits}`, original: `${-year} BC`, placeId }
    // Two digits alone could be a day, so people write the era.
    const written = year < 100 ? `AD ${year}` : String(year)
    if (!this.#random.chance(exactRate)) {
      return { year, formal: `A+${digits}`, original: `about ${written}`, placeId }
    }
    const month = this.#random.between(1, 12)
    const day = this.#random.between(1, 28)
    const formal = `+${digits}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return { year, formal, original: `${day} ${MONTHS[month - 1]} ${written}`, placeId }
  }

  #makePlaces(): Place[] {
    const { placeCount, placesWithoutCoordinatesRate } = this.#options
    // A fixed count, not a chance, so even a short list has both kinds.
    const without = Math.round(placeCount * placesWithoutCoordinatesRate)
    return Array.from({ length: placeCount }, (_, index): Place => {
      const isLocated = index >= without
      return {
        id: `P${index + 1}`,
        name: `${PLACE_NAMES[index % PLACE_NAMES.length]} ${index + 1}`,
        standardName: null,
        lat: isLocated ? this.#random.between(-600, 600) / 10 : null,
        lng: isLocated ? this.#random.between(-1700, 1700) / 10 : null,
        countryCode: isLocated ? COUNTRY_CODES[index % COUNTRY_CODES.length] : null,
        precision: isLocated ? 'point' : 'unknown',
        approximate: false,
      }
    })
  }
}
