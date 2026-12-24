import { test } from '@japa/runner'
import type { LifeEvent, TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { correctPlaces } from '#domain/place_corrections/correct_places'
import { correctionReport } from '#domain/place_corrections/correction_report'
import type { PlaceCorrection } from '#domain/place_corrections/place_correction'

const at = (year: number | null, placeId: string | null = 'plain'): LifeEvent => ({
  ...{ year, formal: null, original: null, placeId },
})
const place = (id: string, name: string, standardName: string | null, countryCode = 'BR') => ({
  ...{ id, name, standardName, countryCode, lat: 1, lng: -50 },
})
const PLACES = [
  place('plain', 'Zandrobar', null),
  place('standard', 'Zandrobar', 'Zandrobar, Quarzel'),
  place('other', 'Fizz', null),
]
const correction = (changes: Partial<PlaceCorrection> = {}): PlaceCorrection => ({
  ...{ place: 'Zandrobar', standard: null, centuries: 'all', country: 'GE' },
  ...changes,
})
const treeOf = (...births: (LifeEvent | null)[]): TreeData =>
  smallTree(Object.fromEntries(births.map((born, index) => [`p${index}`, born ? { born } : {}])), {
    places: PLACES,
  })
const said = ({ persons }: TreeData) => persons.map(({ birth }) => birth?.correctedCountry)

test.group('Correct places', () => {
  test('test_a_place_is_found_by_its_two_texts', ({ assert }) => {
    const tree = treeOf(at(500, 'plain'), at(500, 'standard'), at(500, 'other'))

    assert.deepEqual(said(correctPlaces(tree, [correction()])), ['GE', undefined, undefined])
    assert.deepEqual(
      said(correctPlaces(tree, [correction({ standard: 'Zandrobar, Quarzel', country: null })])),
      [undefined, null, undefined]
    )
    for (const near of ['zandrobar', 'Zandrobar ', 'Zandroba']) {
      assert.deepEqual(said(correctPlaces(tree, [correction({ place: near })])), [
        ...[undefined, undefined, undefined],
      ])
    }
  })

  test('test_only_the_events_of_its_centuries_are_corrected', ({ assert }) => {
    const tree = treeOf(at(399), at(400), at(499), at(500), at(null), at(-1), at(0))

    assert.deepEqual(said(correctPlaces(tree, [correction({ centuries: [5] })])), [
      ...[undefined, 'GE', 'GE', undefined, undefined, undefined, undefined],
    ])
    assert.deepEqual(said(correctPlaces(tree, [correction({ centuries: [0] })])), [
      ...[undefined, undefined, undefined, undefined, undefined, 'GE', undefined],
    ])
    assert.deepEqual(said(correctPlaces(tree, [correction()])), Array(7).fill('GE'))
  })

  test('test_two_corrections_of_a_place_each_take_their_centuries', ({ assert }) => {
    const both = [correction({ centuries: [5] }), correction({ centuries: [6, 7], country: null })]
    assert.deepEqual(said(correctPlaces(treeOf(at(450), at(650), at(750)), both)), [
      ...['GE', null, undefined],
    ])
  })

  test('test_births_deaths_and_marriages_are_corrected_the_same', ({ assert }) => {
    const tree = smallTree(
      { me: { born: at(500), died: at(550) }, you: {} },
      { places: PLACES, couples: [{ person1Id: 'me', person2Id: 'you', marriage: at(520) }] }
    )
    const { persons, couples } = correctPlaces(tree, [correction()])
    assert.equal(persons[0].birth?.correctedCountry, 'GE')
    assert.equal(persons[0].death?.correctedCountry, 'GE')
    assert.equal(couples[0].marriage?.correctedCountry, 'GE')
  })

  test('test_the_tree_that_was_given_is_left_alone', ({ assert }) => {
    const tree = treeOf(at(500), null, at(500, null), at(500, 'nowhere'))
    const before = structuredClone(tree)

    assert.strictEqual(correctPlaces(tree, []), tree)
    const corrected = correctPlaces(tree, [correction()])
    assert.deepEqual(said(corrected), ['GE', undefined, undefined, undefined])
    assert.deepEqual(tree, before)
    assert.deepEqual(corrected.places, tree.places)
  })
})

test.group('Correction report', () => {
  test('test_the_report_counts_events_by_how_they_are_shown', ({ assert }) => {
    const tree = treeOf(
      ...[at(450), at(550), at(650), at(750), at(850)],
      ...[at(450, 'standard'), at(1700, 'other')]
    )
    const report = correctionReport(tree, [
      correction({ centuries: [5, 6] }),
      correction({ centuries: [7], country: null }),
      correction({ centuries: [8], country: 'BR' }),
      correction({ centuries: [9], country: 'MX' }),
      correction({ centuries: [20], country: 'FR' }),
      correction({ place: 'Nowhere' }),
    ])

    assert.deepEqual(report, {
      corrections: 6,
      matchedPlaces: 1,
      events: { country: 2, doubtful: 2, vouched: 1 },
      withoutPlace: 1,
      withoutEvents: 1,
      outOfTheirTime: 1,
    })
  })

  test('test_a_correction_that_is_in_time_for_some_events_is_still_counted', ({ assert }) => {
    const american = [correction({ country: 'MX' })]
    const report = correctionReport(treeOf(at(500), at(600), at(1800)), american)

    assert.deepEqual(report.events, { country: 1, doubtful: 2, vouched: 0 })
    assert.equal(report.outOfTheirTime, 1)
  })

  test('test_places_with_the_same_texts_are_all_matched', ({ assert }) => {
    const twin = place('twin', 'Zandrobar', null)
    const tree = { ...treeOf(at(500)), places: [...treeOf().places, twin] } as TreeData
    assert.equal(correctionReport(tree, [correction()]).matchedPlaces, 2)
    assert.equal(correctionReport(tree, [correction()]).withoutPlace, 0)
  })
})
