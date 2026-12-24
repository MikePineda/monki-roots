import { test } from '@japa/runner'
import { buildTreeGraph } from '@monkiroots/shared'
import type { TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { locatedPlace } from '#domain/tree_import/located_place'
import { placeReport } from '#domain/tree_import/place_report'

const bornIn = (placeId: string) => ({ year: 1700, formal: null, original: null, placeId })
/** The name is the id. */
const place = (name: string, lat: number | null = null) =>
  locatedPlace({ id: name, name, standardName: null, lat, lng: lat })

const reportOf = (tree: TreeData) => placeReport(buildTreeGraph(tree))

/** One person per place, all born there. */
function treeOf(names: string[], livingIn: string[] = []) {
  return smallTree(
    Object.fromEntries(
      [...names.map((name) => [name, false]), ...livingIn.map((name) => [name, true])].map(
        ([name, living], index) => [
          `p${index}`,
          { born: bornIn(name as string), living: living as boolean },
        ]
      )
    ),
    { places: [...new Set([...names, ...livingIn])].map((name) => place(name)) }
  )
}

test.group('Place report', () => {
  test('test_places_are_counted_by_country_precision_and_match', ({ assert }) => {
    const names = ['España', 'Jalisco', 'Villa Serena, Nueva España', 'Tarn Hollow']
    const tree = treeOf(names)
    tree.places.push(place('Villa Serena, Francia', 1), place('', 2))

    const { unmatchedEndings, ...counts } = reportOf(tree)

    assert.deepEqual(counts, {
      total: 6,
      withCountry: 4,
      byPrecision: { point: 2, locality: 1, region: 1, country: 1, unknown: 1 },
      byMatch: { country: 2, subdivision: 1, historic: 1, coordinates: 1, none: 1 },
      tooBroad: 0,
      eventsOutOfTheirTime: 0,
    })
    assert.deepEqual(unmatchedEndings, [])
  })

  test('test_the_import_report_lists_unmatched_fragments_without_personal_text', ({ assert }) => {
    const report = reportOf(
      treeOf(
        [
          'Villa Serena, Bramasol',
          'Vexmouth, BRAMASOL',
          'Tarn Hollow, Bramasol',
          'Quarzelia, Upper Fizz',
          'Zandria, Upper Fizz',
          // Whole texts, a text of one person, an address and a terminal command.
          'Port Glimmer',
          'Vexmouth, the house of Zorvan',
          'Vexmouth, Glim Street 7',
          'Zandria, Glim Street 7',
          'Vexmouth, \u001b[31mred',
          'Zandria, \u001b[31mred',
          'Shared, Secretia',
        ],
        ['Shared, Secretia', 'The blue house, Secretia', 'The red house, Secretia']
      )
    )

    assert.deepEqual(report.unmatchedEndings, [
      { ending: 'Bramasol', places: 3 },
      { ending: 'Upper Fizz', places: 2 },
    ])
  })

  test('test_places_larger_than_a_country_are_counted_and_not_listed_as_unmatched', ({
    assert,
  }) => {
    const report = reportOf(
      treeOf([
        ...['X, Soviet Union', 'Y, Soviet Union', 'X, Europe', 'Y, Europe', 'Africa'],
        ...['X, Bramasol', 'Y, Bramasol', 'Lusitania, Roman Empire'],
      ])
    )

    assert.equal(report.tooBroad, 5)
    assert.equal(report.withCountry, 1)
    assert.deepEqual(report.unmatchedEndings, [{ ending: 'Bramasol', places: 2 }])
  })

  test('test_events_in_a_land_before_its_time_are_counted_one_by_one', ({ assert }) => {
    const at = (year: number | null, placeId = 'Zandrobar, Brazil') => ({
      ...{ year, formal: null, original: null, placeId },
    })
    const tree = smallTree(
      {
        old: { born: at(500), died: at(550) },
        recent: { born: at(1700), died: at(null) },
        elsewhere: { born: at(500, 'Zandrobar, Italy') },
      },
      {
        places: [place('Zandrobar, Brazil'), place('Zandrobar, Italy')],
        couples: [
          { person1Id: 'old', person2Id: 'recent', marriage: at(520) },
          { person1Id: 'old', person2Id: 'elsewhere', marriage: null },
        ],
      }
    )

    const { eventsOutOfTheirTime, withCountry } = reportOf(tree)

    assert.equal(eventsOutOfTheirTime, 3)
    // The place itself keeps its country: it is right for somebody else.
    assert.equal(withCountry, 2)
  })

  test('test_a_birth_without_a_year_counts_when_the_children_came_before_the_land', ({
    assert,
  }) => {
    const undated = { ...bornIn('Zandrobar, Brazil'), year: null }
    const familyOf = (year: number) =>
      smallTree(
        { child: { father: 'old', born: year }, old: { born: undated } },
        { places: [place('Zandrobar, Brazil')] }
      )

    assert.equal(reportOf(familyOf(1200)).eventsOutOfTheirTime, 1)
    assert.equal(reportOf(familyOf(1600)).eventsOutOfTheirTime, 0)
  })

  test('test_a_marriage_of_somebody_who_may_be_living_gives_no_fragment', ({ assert }) => {
    const tree = smallTree(
      { a: {}, b: { living: true } },
      {
        places: [place('X, Secretia'), place('Y, Secretia')],
        couples: [
          { person1Id: 'a', person2Id: 'b', marriage: bornIn('X, Secretia') },
          { person1Id: 'a', person2Id: 'ghost', marriage: bornIn('Y, Secretia') },
        ],
      }
    )

    assert.deepEqual(reportOf(tree).unmatchedEndings, [])
  })

  test('test_the_fragments_come_from_the_text_that_decided', ({ assert }) => {
    const tree = treeOf(['X, Typed', 'Y, Typed'])
    tree.places = tree.places.map((entry) =>
      locatedPlace({ ...entry, standardName: `${entry.id}, Bramasol` })
    )

    assert.deepEqual(reportOf(tree).unmatchedEndings, [{ ending: 'Bramasol', places: 2 }])
  })

  test('test_at_most_twenty_fragments_are_listed', ({ assert }) => {
    const letters = [...'abcdefghijklmnopqrstuvwxy']
    const names = letters.flatMap((letter) => [`X, Bram${letter}`, `Y, Bram${letter}`])

    assert.lengthOf(reportOf(treeOf(names)).unmatchedEndings, 20)
  })
})
