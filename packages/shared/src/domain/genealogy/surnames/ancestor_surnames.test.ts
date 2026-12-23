import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallEvent, smallPlaces } from '../../../testing/small_event.ts'
import { SeededRandom } from '../../../testing/seeded_random.ts'
import { syntheticTree } from '../../../testing/synthetic_tree.ts'
import { smallTree } from '../../../testing/small_tree.ts'
import { buildTreeGraph, UnknownPersonError } from '../tree_graph.ts'
import { ancestorSurnames } from './ancestor_surnames.ts'
import { paternalSurname } from './paternal_surname.ts'
import { surnameThread } from './surname_thread.ts'

const graph = buildTreeGraph(
  smallTree(
    {
      me: { surname: 'Glim Tarn', father: 'f', mother: 'm' },
      f: { surname: 'Glim Fizz', father: 'ff', mother: 'fm', born: smallEvent('+1950', 'XA') },
      ff: { surname: 'GLIM', father: 'fff', born: smallEvent('+1920', 'XB') },
      fff: { surname: 'Glim', born: smallEvent('A+1790', 'XC?') },
      fm: { surname: 'Fizz', father: 'fmf' },
      fmf: { surname: 'Glím', born: smallEvent('+1890', 'XB') },
      m: { surname: 'Tarn', father: 'mf', mother: 'mm' },
      mf: { surname: 'Tarn' },
      mm: { surname: '' },
      aunt: { surname: 'Skrindle', father: 'ff' },
    },
    { places: smallPlaces('XA', 'XB', 'XC?') }
  )
)

test('test_the_surnames_of_the_ancestors_are_ranked', () => {
  const { surnames, totals } = ancestorSurnames(graph, 'me')

  assert.deepEqual(
    surnames.map(({ key, ancestors }) => [key, ancestors]),
    [
      ['glim', 4],
      ['tarn', 2],
      ['fizz', 1],
    ]
  )
  assert.deepEqual(totals, { ancestors: 8, withoutSurname: 1, distinct: 3, carriedByOne: 1 })
})

test('test_a_ranked_surname_says_how_where_and_when', () => {
  const [{ longestThread, ...glim }] = ancestorSurnames(graph, 'me').surnames

  assert.deepEqual(glim, {
    ...{ surname: 'Glim', key: 'glim', otherSpellings: ['GLIM', 'Glím'], spellings: 3 },
    ...{ ancestors: 4, nearestGeneration: 1, nearestBranches: [] },
    branches: ['fathersFather', 'fathersMother'],
    earliestYear: { year: 1890, event: 'birth' },
    centuries: { from: 18, to: 20 },
    countries: [
      { countryCode: 'XB', ancestors: 2 },
      { countryCode: 'XA', ancestors: 1 },
    ],
  })
  assert.deepEqual(
    longestThread.steps.map(({ personId, generation }) => [personId, generation]),
    [
      ['f', 1],
      ['ff', 2],
      ['fff', 3],
    ]
  )
})

test('test_among_equals_the_nearest_surname_goes_first_and_then_by_key', () => {
  const tied = buildTreeGraph(
    smallTree({
      me: { father: 'f', mother: 'm' },
      f: { surname: 'Vexla', father: 'ff' },
      m: { surname: 'Morp' },
      ff: { surname: 'Alfizz' },
    })
  )
  const keys = ancestorSurnames(tied, 'me').surnames.map(({ key }) => key)
  assert.deepEqual(keys, ['morp', 'vexla', 'alfizz'])
})

test('test_a_page_of_the_ranking_keeps_the_totals_of_all', () => {
  const all = ancestorSurnames(graph, 'me')
  const page = ancestorSurnames(graph, 'me', { limit: 1, offset: 1 })
  assert.deepEqual(page, { totals: all.totals, surnames: [all.surnames[1]] })
  assert.deepEqual(ancestorSurnames(graph, 'me', { offset: 9 }).surnames, [])
  assert.deepEqual(ancestorSurnames(graph, 'me', { limit: -1 }).surnames, [])
})

test('test_an_ancestor_reached_by_many_paths_is_counted_once', () => {
  // Thirty generations of brothers who marry sisters: 2^29 paths to the first couple.
  const persons = Object.fromEntries(
    Array.from({ length: 30 }, (_, n) =>
      ['f', 'm'].map((side) => [
        `${side}${n}`,
        { surname: 'Glim', ...(n < 29 && { father: `f${n + 1}`, mother: `m${n + 1}` }) },
      ])
    ).flat()
  )
  const collapsed = buildTreeGraph(smallTree({ me: { father: 'f0', mother: 'm0' }, ...persons }))
  const { surnames, totals } = ancestorSurnames(collapsed, 'me')
  assert.equal(totals.ancestors, 60)
  assert.equal(surnames[0].ancestors, 60)
  assert.equal(surnames[0].longestThread.generations, 30)
})

test('test_nobody_above_the_viewer_is_an_empty_ranking', () => {
  const alone = buildTreeGraph(smallTree({ me: { surname: 'Glim' } }))
  assert.deepEqual(ancestorSurnames(alone, 'me'), {
    totals: { ancestors: 0, withoutSurname: 0, distinct: 0, carriedByOne: 0 },
    surnames: [],
  })
  assert.throws(() => ancestorSurnames(graph, 'nobody'), UnknownPersonError)
})

test('test_the_ranking_agrees_with_asking_person_by_person', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const tree = syntheticTree({
      ...{ seed, personCount: 200, depth: 20, collapseRate: 0.3, cycles: seed % 3 },
      twoSurnames: true,
    })
    const random = new SeededRandom(seed)
    const built = buildTreeGraph(tree)
    const viewer = random.pick(tree.persons.slice(0, 20)).id
    const ancestors = new Set<number>()
    const climb = [built.indexById.get(viewer)!]
    for (const row of climb) {
      for (const parent of [built.fatherOf[row], built.motherOf[row]]) {
        if (parent < 0 || ancestors.has(parent)) continue
        ancestors.add(parent)
        climb.push(parent)
      }
    }
    const counts = new Map<string, number>()
    const longest = new Map<string, number>()
    for (const row of ancestors) {
      const { id } = built.persons[row]
      const key = paternalSurname(built, id)?.key
      if (key === undefined) continue
      counts.set(key, (counts.get(key) ?? 0) + 1)
      longest.set(key, Math.max(longest.get(key) ?? 0, surnameThread(built, id)!.generations))
    }
    const { surnames, totals } = ancestorSurnames(built, viewer, { limit: 1000 })
    assert.equal(totals.ancestors, ancestors.size, `seed ${seed}`)
    assert.equal(surnames.length, counts.size)
    for (const { key, ancestors: carriers, longestThread } of surnames) {
      assert.equal(carriers, counts.get(key), `seed ${seed}`)
      assert.equal(longestThread.generations, longest.get(key), `seed ${seed}`)
    }
  }
})

test('test_surnames_that_look_the_same_are_one_whatever_invisible_character_they_hold', () => {
  const lookalikes = buildTreeGraph(
    smallTree({
      me: { father: 'dad', mother: 'mum' },
      dad: { surname: 'Glim', father: 'grandpa' },
      grandpa: { surname: 'Glim\u200b' },
      mum: { surname: '\u200eGl\u200dim' },
    })
  )
  const [glim, ...others] = ancestorSurnames(lookalikes, 'me').surnames

  assert.deepEqual(others, [])
  assert.deepEqual([glim.surname, glim.key, glim.ancestors, glim.spellings], ['Glim', 'glim', 3, 1])
})

test('test_a_surname_comes_from_no_country_when_its_births_are_out_of_their_time', () => {
  const placed = buildTreeGraph(
    smallTree(
      {
        me: { father: 'f' },
        f: { surname: 'Glim', father: 'ff', born: smallEvent('+1700', 'BR') },
        ff: { surname: 'Glim', born: smallEvent('+0500', 'BR') },
      },
      { places: smallPlaces('BR') }
    )
  )
  assert.deepEqual(ancestorSurnames(placed, 'me').surnames[0].countries, [
    { countryCode: 'BR', ancestors: 1 },
  ])
})
