import { redactLiving, treeStats, type TreeData } from '@monkiroots/shared'
import { collapsedFamily, eightSurnames } from '../../../testing/families-of-the-sky'
import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily } from '../../../testing/fictional-family'
import { annotateTree } from '../tree/annotated_tree'
import { SKY_PAGE } from './sky_page_size'
import { NO_STAR } from './spanning_tree'
import { ViewerSky } from './viewer_sky'

const skyOf = (tree: TreeData, viewerId = tree.rootPersonId) =>
  new ViewerSky(annotateTree(tree), viewerId)
const names = (tree: TreeData) =>
  skyOf(tree)
    .chart()
    .constellations.map(({ surname, isShared, kinship, branch }) => [
      surname,
      isShared,
      kinship.es,
      branch,
    ])

describe('ViewerSky', () => {
  it('test_the_constellations_are_the_branches_of_the_great_grandparents', () => {
    expect(names(eightSurnames())).toEqual([
      ['Glim', false, 'bisabuelo', 'fathersFather'],
      ['Tarn', false, 'bisabuela', 'fathersFather'],
      ['Fizz', false, 'bisabuelo', 'fathersMother'],
      ['Vex', false, 'bisabuela', 'fathersMother'],
      ['Quand', false, 'bisabuelo', 'mothersFather'],
      ['Morp', false, 'bisabuela', 'mothersFather'],
      ['Zand', false, 'bisabuelo', 'mothersMother'],
      ['Wob', false, 'bisabuela', 'mothersMother'],
    ])
  })

  it('test_the_head_of_a_constellation_is_called_by_its_gender', () => {
    const tree = smallTree({
      me: { mother: 'mum' },
      mum: { father: 'granny' },
      granny: { gender: 'female', father: 'one', mother: 'two' },
      one: { gender: 'female' },
      two: { gender: 'female' },
    })
    const { constellations } = skyOf(tree).chart()
    expect(constellations.map(({ kinship }) => kinship.es)).toEqual(['bisabuela', 'bisabuela'])
    expect(constellations.map(({ branch }) => branch)).toEqual(['mothersMother', 'mothersMother'])
    expect(constellations.map(({ grandparentGender }) => grandparentGender)).toEqual([
      ...['female', 'female'],
    ])
  })

  it('test_fewer_great_grandparents_make_fewer_constellations', () => {
    expect(names(fictionalFamily())).toEqual([['Vexlantis', false, 'bisabuelo', 'fathersFather']])
    expect(names(smallTree({ me: { father: 'dad' }, dad: { father: 'a' } }))).toEqual([])
  })

  it('test_a_constellation_without_a_surname_has_the_kinship_of_its_head', () => {
    const tree = eightSurnames()
    for (const person of tree.persons) if (person.surname === 'Tarn') person.surname = ''
    expect(names(tree)[1]).toEqual([null, false, 'bisabuela', 'fathersFather'])
  })

  it('test_two_constellations_with_one_surname_are_told_apart', () => {
    const tree = eightSurnames()
    // The same surname, whatever the accents.
    for (const person of tree.persons) if (person.surname === 'Wob') person.surname = 'Glím'
    const found = names(tree)

    expect(found.filter(([, isShared]) => isShared)).toEqual([
      ['Glim', true, 'bisabuelo', 'fathersFather'],
      ['Glím', true, 'bisabuela', 'mothersMother'],
    ])
    expect(new Set(found.map((name) => name.slice(2).join())).size).toBe(8)
  })

  it('test_a_name_goes_beyond_the_stars_of_its_own_constellation', () => {
    for (const tree of [collapsedFamily(), collapsedFamily(9)]) {
      const { x, y, constellationOf, constellations } = skyOf(tree).chart()
      for (const [at, name] of constellations.entries()) {
        const own = [...constellationOf.keys()].filter((star) => constellationOf[star] === at + 1)
        const radius = Math.hypot(name.x, name.y)
        const farthest = Math.max(...own.map((star) => Math.hypot(x[star], y[star])))

        // The others have a line that goes on to the rim.
        if (farthest < 0.7) expect(radius).toBeGreaterThan(farthest)
        expect(radius).toBeLessThan(0.9)
        // In the direction of its head.
        expect(x[own[0]] * name.x + y[own[0]] * name.y).toBeCloseTo(
          Math.hypot(x[own[0]], y[own[0]]) * radius
        )
      }
    }
  })

  it('test_a_name_keeps_off_the_stars_that_reach_the_rim', () => {
    const { x, y, constellationOf, constellations } = skyOf(eightSurnames()).chart()
    for (const [at, name] of constellations.entries()) {
      const head = constellationOf.indexOf(at + 1)
      expect(Math.hypot(x[head] - name.x, y[head] - name.y)).toBeGreaterThan(0.1)
      expect(Math.hypot(name.x, name.y)).toBeLessThan(0.9)
    }
  })

  it('test_the_nearest_belong_to_no_constellation_and_the_rest_to_one', () => {
    const { constellationOf, hangsFrom, constellations } = skyOf(
      syntheticTree({ seed: 4, personCount: 900, depth: 9 })
    ).chart()
    const near = constellationOf.filter((constellation) => constellation === 0)

    expect(near.length).toBeLessThanOrEqual(7)
    for (const [star, constellation] of constellationOf.entries()) {
      const child = constellationOf[hangsFrom[star]] ?? 0
      if (child !== 0) expect(constellation).toBe(child)
    }
    for (const [at, { stars }] of constellations.entries()) {
      expect(constellationOf.filter((one) => one === at + 1)).toHaveLength(stars)
    }
  })

  it('test_a_constellation_says_what_is_in_it', () => {
    const [only] = skyOf(fictionalFamily()).chart().constellations
    expect(only).toMatchObject({
      stars: 3,
      nearest: 3,
      deepest: 5,
      oldest: { year: 1100, isEstimate: false },
      legendary: 1,
      severalPaths: 3,
    })
  })

  it('test_the_oldest_year_is_never_that_of_somebody_living', () => {
    const tree = smallTree({
      me: { father: 'dad', living: true },
      dad: { father: 'a', living: true },
      a: { father: 'b', living: true },
      b: { father: 'c', born: 1900, living: true },
      c: { born: 1905 },
    })
    expect(skyOf(tree).chart().constellations[0].oldest?.year).toBe(1905)
    expect(skyOf(redactLiving(tree, 'hidden')).chart().constellations[0].oldest?.year).toBe(1905)
  })

  it('test_the_chart_counts_every_known_ancestor_once', () => {
    const tree = collapsedFamily()
    const sky = skyOf(tree).chart()

    expect(sky.ancestors).toBe(
      treeStats(annotateTree(tree).graph, tree.rootPersonId).distinctAncestors
    )
    expect(sky.ancestors).toBe(sky.x.length - 1)
    expect(sky.severalPaths).toBe(sky.isDouble.filter((one) => one === 1).length)
    expect(sky.legendary).toBe(sky.isHollow.filter((one) => one === 1).length)
    expect(sky.radii).toHaveLength(sky.deepest + 1)
  })

  it('test_a_legendary_star_is_hollow_and_a_living_one_never_is', () => {
    const tree = fictionalFamily()
    const hollow = (sky: ViewerSky) =>
      Array.from(sky.chart().isHollow.keys())
        .filter((star) => sky.chart().isHollow[star] === 1)
        .map((star) => sky.star(star)!.person.id)

    expect(hollow(skyOf(tree))).toEqual(['myth'])
    tree.persons.find(({ id }) => id === 'myth')!.living = true
    expect(hollow(skyOf(tree))).toEqual([])
  })

  it('test_a_star_says_who_it_is_and_which_stars_are_next_to_it', () => {
    const sky = skyOf(fictionalFamily())
    const founder = 6
    const star = sky.star(founder)!

    expect(star).toMatchObject({
      person: { id: 'founder', kinship: { value: { kind: 'ancestor', generations: 3 } } },
      generation: 3,
      branch: 'fathersFather',
      severalPaths: true,
      father: 7,
      mother: NO_STAR,
    })
    expect(sky.star(star.child)!.person.id).toBe('grandpa')
    expect(sky.star(star.father)!.person.id).toBe('undated')
    // The father of the mother's father hangs from the other side, and is still their father.
    expect(sky.star(5)).toMatchObject({ person: { id: 'mumsDad' }, father: founder })
    for (const nobody of [-1, 9, 1.5]) expect(sky.star(nobody)).toBeNull()
  })

  it('test_a_star_knows_the_stars_of_its_family_by_who_they_are', () => {
    const sky = skyOf(fictionalFamily())
    const dad = Array.from(sky.chart().x.keys()).find(
      (star) => sky.star(star)!.person.id === 'dad'
    )!
    const near = sky.star(dad)!.near

    // Both parents, the child, and the other parent of that child.
    expect(near.map(({ id }) => id).sort()).toEqual(['grandma', 'grandpa', 'mum', 'root'])
    for (const { id, star } of near) expect(sky.star(star)!.person.id).toBe(id)
    // Whoever is no star is not there: the pole has no children in the sky.
    expect(
      sky
        .star(0)!
        .near.map(({ id }) => id)
        .sort()
    ).toEqual(['dad', 'mum'])
  })

  it('test_the_persons_of_a_constellation_come_nearest_first_and_some_at_a_time', () => {
    const sky = skyOf(syntheticTree({ seed: 9, personCount: 4000, depth: 13 }))
    const at = sky
      .chart()
      .constellations.reduce(
        (most, { stars }, index, all) => (stars > all[most].stars ? index : most),
        0
      )
    const { stars, deepest } = sky.chart().constellations[at]
    const page = (page: number, generation = 0) =>
      sky.persons({ constellation: at + 1, generation, page })

    expect(stars).toBeGreaterThan(SKY_PAGE * 2)
    expect(page(0).rows).toHaveLength(SKY_PAGE)
    expect(page(0).total).toBe(stars)
    const all = Array.from({ length: Math.ceil(stars / SKY_PAGE) }, (_, n) => page(n).rows).flat()
    expect(new Set(all.map(({ id }) => id)).size).toBe(stars)
    const generations = all.map(({ generation }) => generation)
    expect(generations).toEqual([...generations].sort((a, b) => a - b))
    expect(page(1000).rows).toEqual([])

    // From any generation on: a list of thousands is not walked page by page.
    const last = page(0, deepest)
    expect(last.rows.every(({ generation }) => generation === deepest)).toBe(true)
    expect(last.total).toBe(generations.filter((one) => one === deepest).length)
  })

  it('test_the_viewer_the_parents_and_the_grandparents_have_a_list_of_their_own', () => {
    const { rows, total } = skyOf(fictionalFamily()).persons({
      ...{ constellation: 0, generation: 0, page: 0 },
    })
    expect(rows.map(({ id }) => id)).toEqual([
      'root',
      'dad',
      'mum',
      'grandpa',
      'grandma',
      'mumsDad',
    ])
    expect(total).toBe(6)
  })

  it('test_the_sky_of_35000_persons_and_120_generations_stays_within_its_budget', () => {
    const tree = annotateTree(
      syntheticTree({
        ...{ seed: 5, personCount: 35_000, depth: 24, spineLength: 120 },
        ...{ collapseRate: 0.2, siblingRate: 0, realShape: true, twoSurnames: true },
      })
    )
    const viewerId = tree.graph.persons[0].id
    let sky!: ReturnType<ViewerSky['chart']>
    const { chart } = cpuMsInTurns(5, () => ({
      chart: () => (sky = new ViewerSky({ ...tree, graph: { ...tree.graph } }, viewerId).chart()),
    }))

    expect(sky.ancestors).toBeGreaterThan(30_000)
    expect(sky.deepest).toBeGreaterThanOrEqual(110)
    // About 50 ms on a laptop at work; CI is three times slower.
    expect(chart[0], `rounds of ${chart.map(Math.round).join(', ')} ms`).toBeLessThan(BUDGET_MS)
  })
})

/** Processor time in the worker, for the whole chart. */
const BUDGET_MS = 200
