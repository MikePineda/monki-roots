import type { EstimatedYear, GrandparentBranch } from '@monkiroots/shared'
import { centuryOf, centuryStep, centuryText, type CenturyStep } from '../century'
import type { Language } from '../language'
import { numberText } from '../number_text'
import type { Phrase } from '../phrase'
import type { FanPerson } from '../tree/ancestor_fan'
import { GRANDPARENTS, type GrandparentSlot } from '../tree/grandparent_slot'
import { grandparentWord } from '../tree/grandparent_word'
import { OWN_ANCESTOR_PLACES } from '../tree/own_ancestry'
import { countryName } from './country_name'
import type { FanChoice } from './fan_address'
import { ancestorPlaces, type FanPlace } from './fan_places'
import { isDeviceOnly } from '../tree/device_only_person'

/** A text ready to be shown, or one of the catalogs. */
export type FanText = string | Phrase

/** Steps of the one ramp that centuries, ages and completeness share, faintest first. */
type RampStep = CenturyStep

export type FanTone =
  | 'ink'
  | `crest-${GrandparentSlot}`
  | `branch-${GrandparentSlot}`
  | `ramp-${RampStep}`
  /** The chosen country; `marked-about` when the record leaves a doubt. */
  | 'marked'
  | 'marked-about'
  /** Any other country. */
  | 'quiet'
  /** Somebody known without the value of this colour. */
  | 'blank'

export interface FanMark {
  tone: FanTone
  /** What the chart may print, the best first; empty where it would not be read well. */
  short: string[]
  /** The same for the table and the panel. */
  value: FanText
}

export interface FanLegendItem {
  id: string
  tone: FanTone | 'unknown'
  /** The grandparent of the entry: it adds the shape. */
  slot: GrandparentSlot | null
  label: FanText
  /** Written in the sectors. */
  code: string | null
  count: number
  /** Set where the entry is a choice. */
  selected?: boolean
}

export interface FanColouring {
  markAt(position: number): FanMark
  legend: FanLegendItem[]
}

type Classified = FanMark & { group: Omit<FanLegendItem, 'count'> }
type Colour = (place: FanPlace) => Classified

/** Colours the known places and says, in words, what each colour means. */
export function fanColouring(
  places: readonly FanPlace[],
  generations: number,
  choice: Pick<FanChoice, 'colour' | 'country'>,
  language: Language
): FanColouring {
  const ancestors = ancestorPlaces(places)
  const coloured = colourOf(ancestors, choice, language)
  // Of whoever exists on a device only nothing is recorded, so no colour says anything of them.
  const colour: Colour = (place) => (isDeviceOnly(place.person.id) ? UNSAID : coloured(place))
  const marks = new Map(places.map((place) => [place.position, colour(place)]))
  const legend =
    choice.colour === 'country'
      ? countryLegend(ancestors, choice.country, language)
      : countGroups(ancestors.map(({ position }) => marks.get(position)!.group))
  const unknown = 2 ** (generations + 1) - 2 - ancestors.length
  return {
    markAt: (position) => marks.get(position)!,
    legend: [
      ...legend,
      ...(unknown > 0
        ? [{ ...entry('unknown', 'unknown', text('fan.unknown')), count: unknown }]
        : []),
    ],
  }
}

function colourOf(
  ancestors: readonly FanPlace[],
  { colour, country }: Pick<FanChoice, 'colour' | 'country'>,
  language: Language
): Colour {
  switch (colour) {
    case 'grandparent':
      return byGrandparent(ancestors)
    case 'country':
      return byCountry(countryCodes(ancestors), country, language)
    case 'century':
      return ({ person }) => byCentury(person, language)
    case 'longevity':
      return ({ person }) => byAge(person, language)
    case 'completeness':
      return ({ person }) => byKnownAncestors(person, language)
  }
}

// Grandparents ---------------------------------------------------------------

function byGrandparent(ancestors: readonly FanPlace[]): Colour {
  const persons = GRANDPARENTS.map(
    (_, at) => ancestors.find(({ position }) => position === 4 + at)?.person
  )
  const given = persons.map((person) => person?.givenName.trim())
  const names = GRANDPARENTS.map((branch: GrandparentBranch, at) => {
    // Two grandparents may share a given name, and a colour alone must not tell them apart.
    const isShared = given.indexOf(given[at]) !== given.lastIndexOf(given[at])
    const name = isShared ? persons[at]?.name.trim() : given[at]
    const word = grandparentWord(branch, persons[at]?.gender ?? 'unknown')
    return name || text(`cover.grandparent.${word}`)
  })
  return ({ position, generation, slot }) => {
    if (slot === null) {
      const value = text(['fan.centre', '', 'fan.fatherSide', 'fan.motherSide'][position])
      return { tone: 'ink', short: [], value, group: entry('parents', 'ink', text('fan.parents')) }
    }
    const label = names[slot - 1]
    return {
      tone: generation === 2 ? `crest-${slot}` : `branch-${slot}`,
      // No ink reads well on all four colours: the names stay on the paper of the second ring.
      short: [],
      value: label,
      group: { ...entry(String(slot), `branch-${slot}`, label), slot },
    }
  }
}

// Countries ------------------------------------------------------------------

/** The most common first; the code breaks a tie, so the list does not depend on the language. */
function countryCodes(ancestors: readonly FanPlace[]): [code: string, count: number][] {
  const counts = new Map<string, number>()
  for (const { person } of ancestors) {
    const code = person.birthCountry?.code
    if (code !== undefined) counts.set(code, (counts.get(code) ?? 0) + 1)
  }
  return [...counts].sort(([a, m], [b, n]) => n - m || (a < b ? -1 : 1))
}

/** An address can ask for a country that is no longer there. */
function chosenCode(codes: readonly [string, number][], country: number): string | undefined {
  return (codes[country] ?? codes[0])?.[0]
}

function byCountry(codes: [string, number][], country: number, language: Language): Colour {
  const chosen = chosenCode(codes, country)
  return ({ person: { birthCountry } }) => {
    if (birthCountry === null) return blank('fan.noCountry')
    const { code, approximate } = birthCountry
    const name = countryName(code, language)
    const isChosen = code === chosen
    const tone = !isChosen ? 'quiet' : approximate ? 'marked-about' : 'marked'
    return {
      tone,
      short: [approximate ? `≈\u00a0${code}` : code],
      value: approximate ? text('fan.aboutCountry', { country: name }) : name,
      group: entry(code, tone, name),
    }
  }
}

function countryLegend(
  ancestors: readonly FanPlace[],
  country: number,
  language: Language
): FanLegendItem[] {
  const codes = countryCodes(ancestors)
  const chosen = chosenCode(codes, country)
  const about = ancestors.filter(
    ({ person }) => person.birthCountry?.approximate && person.birthCountry.code === chosen
  ).length
  const without = ancestors.filter(({ person }) => person.birthCountry === null).length
  return [
    ...codes.map(([code, count]) => ({
      ...entry(code, code === chosen ? 'marked' : 'quiet', countryName(code, language)),
      code,
      count,
      selected: code === chosen,
    })),
    ...(about > 0
      ? [{ ...entry('about', 'marked-about', text('fan.about')), code: '≈', count: about }]
      : []),
    ...(without > 0 ? [{ ...blank('fan.noCountry').group, count: without }] : []),
  ]
}

// Centuries, ages and completeness -------------------------------------------

/** The birth, or the nearest year there is; about the living only what the tree carries. */
function yearOf({ birth, year, living }: FanPerson): EstimatedYear | null {
  if (birth !== null || living) return birth
  // A death, or a year worked out from the family: about when they lived.
  return year && { ...year, isEstimate: true }
}

function byCentury(person: FanPerson, language: Language): Classified {
  const year = yearOf(person)
  if (year === null) return blank('fan.noCentury')
  const century = centuryOf(year.year)
  const step = centuryStep(century)
  const about = (value: string) => (year.isEstimate ? `c.\u00a0${value}` : value)
  const label = (key: string, value: number) => text(key, { century: centuryText(value, language) })
  const group =
    step === 6
      ? text('fan.centuriesNow')
      : label(step === 1 ? 'fan.centuryOrBefore' : 'fan.century', 14 + step)
  return {
    tone: `ramp-${step}`,
    short: [about(centuryText(century, language))],
    value: label(year.isEstimate ? 'fan.aboutCentury' : 'fan.century', century),
    group: entry(`ramp-${step}`, `ramp-${step}`, group),
  }
}

const AGE_BANDS: [from: number, step: RampStep, key: string][] = [
  [80, 6, 'fan.age80'],
  [60, 5, 'fan.age60'],
  [40, 4, 'fan.age40'],
  [20, 2, 'fan.age20'],
  [0, 1, 'fan.age0'],
]

function byAge({ ageAtDeath, living }: FanPerson, language: Language): Classified {
  if (ageAtDeath === null) return blank('fan.noAge', living ? 'fan.alive' : 'fan.noAge')
  const { years, isEstimate } = ageAtDeath
  const [, step, key] = AGE_BANDS.find(([from]) => years >= from) ?? AGE_BANDS[4]
  const count = `${isEstimate ? 'c.\u00a0' : ''}${numberText(years, language)}`
  return {
    tone: `ramp-${step}`,
    short: [count],
    value: years === 1 ? text('fan.ageOne', { count }) : text('fan.age', { count }),
    group: entry(`ramp-${step}`, `ramp-${step}`, text(key)),
  }
}

function byKnownAncestors({ knownAncestors }: FanPerson, language: Language): Classified {
  const known = numberText(knownAncestors, language)
  const total = numberText(OWN_ANCESTOR_PLACES, language)
  const value = text('fan.knownOf', { known, total })
  if (knownAncestors === 0) return { ...blank('fan.knowNone'), short: [`0/${total}`], value }
  const [step, key]: [RampStep, string] =
    knownAncestors === OWN_ANCESTOR_PLACES
      ? [6, 'fan.knowAll']
      : knownAncestors * 2 >= OWN_ANCESTOR_PLACES
        ? [4, 'fan.knowMost']
        : [2, 'fan.knowSome']
  return {
    tone: `ramp-${step}`,
    short: [`${known}/${total}`],
    value,
    group: entry(`ramp-${step}`, `ramp-${step}`, text(key)),
  }
}

// Shared ---------------------------------------------------------------------

/** The mark of a place whose person is in no record: drawn like the centre, with no value and in no legend. */
const UNSAID: Classified = { tone: 'ink', short: [], value: '', group: entry('unsaid', 'ink', '') }

function text(key: string, params: Record<string, string> = {}): Phrase {
  return { key, params }
}

function entry(id: string, tone: FanLegendItem['tone'], label: FanText) {
  return { id, tone, label, slot: null, code: null }
}

/** Somebody known, without the value: named in the legend, never left out. */
function blank(label: string, value = label): Classified {
  return {
    tone: 'blank',
    short: [],
    value: text(value),
    group: entry('blank', 'blank', text(label)),
  }
}

/** One entry per group, the strongest colour first and what is missing at the end. */
function countGroups(groups: readonly Classified['group'][]): FanLegendItem[] {
  const counted = new Map<string, FanLegendItem>()
  for (const group of groups) {
    const item = counted.get(group.id) ?? { ...group, count: 0 }
    counted.set(group.id, { ...item, count: item.count + 1 })
  }
  const order = ({ id, slot }: FanLegendItem) =>
    id === 'blank' ? 99 : slot !== null ? slot : id === 'parents' ? 10 : -Number(id.slice(-1))
  return [...counted.values()].sort((a, b) => order(a) - order(b))
}
