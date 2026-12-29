import { LAST_CALENDAR_YEAR, VISITOR_SIDES } from '@monkiroots/shared'
import {
  GENERATIONS_PER_STEP,
  LEAST_TREE_GENERATIONS,
  MOST_TREE_GENERATIONS,
} from '../../domain/family_tree/family_tree'
import { BRANCHES_PER_GROWTH } from '../../domain/family_tree/tree_growth'
import { isPlaceNumber, MOST_OPENINGS } from '../../domain/family_tree/tree_opening'
import { LINE_END_LISTS } from '../../domain/line_ends/line_end_lists'
import { CARD_SURNAME_LEVELS } from '../../domain/sharing/card_surname_level'
import { MOST_CONSTELLATIONS } from '../../domain/sky/constellation'
import { SURNAME_LEVELS } from '../../domain/surnames/surname_order'
import { MAX_FAN_GENERATIONS } from '../../domain/tree/ancestor_fan'
import { isDescendantViewer as isDescendant } from '../../domain/tree/descendant_viewer'
import { DEVICE_VIEWER_ID, isDeviceOnly } from '../../domain/tree/device_only_person'
import { GRANDPARENTS } from '../../domain/tree/grandparent_slot'
import { LAST_PAGE_ASKED } from '../../domain/visitor/typed_name'
import { TreeEngineError } from './tree_engine_error'
import {
  isTreeQueryKind,
  type TreeQuery,
  type TreeQueryInput,
  type TreeQueryKind,
} from './tree_queries'

/** Far more than any page asks for, and nothing to work on for long. */
const MAX_PERSONS_ASKED = 1000
const MAX_TEXT_LENGTH = 1000

type Check = (value: unknown) => boolean

const isText: Check = (value) => typeof value === 'string' && value.length <= MAX_TEXT_LENGTH
const isId: Check = (value) => isText(value) && value !== ''
const isIdList: Check = (value) =>
  Array.isArray(value) && value.length <= MAX_PERSONS_ASKED && value.every(isId)
const isOpening = listOf(isPlaceNumber, MOST_OPENINGS)
const isLimit = wholeNumber(1, MAX_PERSONS_ASKED)
const isCount = wholeNumber(0, Number.MAX_SAFE_INTEGER)
const isPage = isCount
/** A page of the answer to a typed name: no tree has more of them. */
const isNamesPage = wholeNumber(0, LAST_PAGE_ASKED)
/** There is no year 0, nor a century 0. */
const isYear = butNotZero(wholeNumber(-LAST_CALENDAR_YEAR, LAST_CALENDAR_YEAR))
const isCentury = butNotZero(wholeNumber(-100, 100))
const isCountryCode: Check = (value) => typeof value === 'string' && /^[A-Z]{2}$/.test(value)
const isGrandparent = oneOf(GRANDPARENTS)
const isRanking = oneOf(['total', 'documented'])
/** A country, and the generation from which only it counts. */
const isFollow: Check = (value) => {
  if (typeof value !== 'object' || value === null) return false
  const { countryCode, from } = value as Record<string, unknown>
  return isCountryCode(countryCode) && isCount(from)
}
/** An ancestor who is in the tree, through whom the viewer descends, and who else beside them: never somebody of the device. */
const isDescendantViewer: Check = (value) => {
  if (!isDescendant(value)) return false
  const { personId, partnerId } = value
  const isOfTheTree = (id: string) => isId(id) && !isDeviceOnly(id)
  return isOfTheTree(personId) && (partnerId === null || isOfTheTree(partnerId))
}
/** As long as the search takes a text: nobody types a longer name. */
const TYPED_NAME = {
  ...{ name: isText, side: oneOf(VISITOR_SIDES) },
  ...{ limit: isLimit, page: isNamesPage },
}
/** Somebody of the tree, never of the device. */
const isTreePersonId: Check = (value) => isId(value) && !isDeviceOnly(value as string)
const JOURNEY_FILTER = { branch: orNull(isGrandparent), follow: orNull(isFollow) }

/** One check for every field of every question: a new one does not compile without its own. */
const FIELDS: { [K in TreeQueryKind]: Record<keyof TreeQueryInput<K>, Check> } = {
  summary: {},
  facts: {},
  feedFacts: {},
  grandparentReach: {},
  longestLines: { ranking: isRanking, limit: isLimit },
  person: { personId: isId },
  search: { text: isText, limit: isLimit },
  nearest: { limit: isLimit },
  persons: { personIds: isIdList },
  surnames: { like: orNull(isText), limit: isLimit },
  viewer: {},
  living: {},
  sides: {},
  whoMayBe: TYPED_NAME,
  parentsMayBe: { ...TYPED_NAME, thisYear: isYear, except: orNull(isTreePersonId) },
  completeness: {},
  pedigreeCollapse: {},
  ancestorFan: { generations: wholeNumber(0, MAX_FAN_GENERATIONS), centreId: orMissing(isId) },
  lineEnds: {},
  lineEndsPage: { list: oneOf(LINE_END_LISTS), branch: orNull(isGrandparent), page: isPage },
  timeline: { untilYear: isYear },
  aliveInYear: { untilYear: isYear, year: isYear, page: isPage },
  lifeLine: { untilYear: isYear, branch: isGrandparent },
  origins: {},
  bornInCountry: { countryCode: isCountryCode, century: orNull(isCentury), page: isPage },
  surnameOrder: { level: oneOf(SURNAME_LEVELS) },
  surnameThreads: {},
  surnameRanking: { text: orNull(isText), page: isPage },
  surnameCarriers: { key: isId, page: isPage },
  surnameGenerations: {},
  sky: {},
  skyStar: { star: isCount },
  skyPersons: {
    constellation: wholeNumber(0, MOST_CONSTELLATIONS),
    generation: isCount,
    page: isPage,
  },
  familyTree: {
    focusId: isId,
    generations: wholeNumber(LEAST_TREE_GENERATIONS, MOST_TREE_GENERATIONS),
    open: isOpening,
  },
  familyTreeBranches: {
    focusId: isId,
    from: listOf(isPlaceNumber, BRANCHES_PER_GROWTH),
    generations: wholeNumber(1, GENERATIONS_PER_STEP),
    to: orNull(isPlaceNumber),
  },
  cardFacts: {},
  cardLine: { branch: isGrandparent, ranking: isRanking },
  cardNumbers: {},
  cardOrigins: {},
  cardFan: {},
  cardSky: {},
  cardGenerations: {},
  cardTimeline: { untilYear: isYear, year: isYear },
  cardSurnames: { level: oneOf(CARD_SURNAME_LEVELS) },
  cardSurname: { key: isId },
  cardAncestor: { personId: isId },
  journey: JOURNEY_FILTER,
  journeyStep: { ...JOURNEY_FILTER, generation: isCount },
  journeyPersons: {
    ...JOURNEY_FILTER,
    generation: isCount,
    countryCode: isCountryCode,
    page: isPage,
  },
}

/** Checks the type, the length and the range of every field. Throws a `TreeEngineError`. */
export function readTreeQuery(query: Readonly<Record<string, unknown>>): TreeQuery {
  const kind = query['kind']
  if (!isTreeQueryKind(kind)) throw new TreeEngineError('E_UNKNOWN_QUERY')
  const checks: [string, Check][] = [
    ['viewerId', isId],
    ['viewerDescends', orMissing(isDescendantViewer)],
    ['legendCutoffYear', orMissing(isYear)],
    ...Object.entries<Check>(FIELDS[kind]),
  ]
  // A device-only viewer comes with the ancestor who places them, and nobody else does.
  const isOfTheDevice = query['viewerId'] === DEVICE_VIEWER_ID
  const isPlaced = query['viewerDescends'] !== undefined
  if (isOfTheDevice !== isPlaced || !checks.every(([field, isGood]) => isGood(query[field]))) {
    throw new TreeEngineError('E_INVALID_REQUEST')
  }
  return query as unknown as TreeQuery
}

function listOf(isGood: Check, most: number): Check {
  return (value) => Array.isArray(value) && value.length <= most && value.every(isGood)
}

function wholeNumber(from: number, to: number): Check {
  return (value) =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= from && value <= to
}

function butNotZero(isGood: Check): Check {
  return (value) => value !== 0 && isGood(value)
}

function oneOf(values: readonly unknown[]): Check {
  return (value) => values.includes(value)
}

function orNull(isGood: Check): Check {
  return (value) => value === null || isGood(value)
}

function orMissing(isGood: Check): Check {
  return (value) => value === undefined || isGood(value)
}
