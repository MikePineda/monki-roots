import { cpuMsInTurns, syntheticTree } from '@monkiroots/shared/testing'
import { below } from '../../../testing/descendants-of'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import type { DescendantViewer } from '../../domain/tree/descendant_viewer'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../../domain/tree/device_only_person'
import { treeEngineErrorCode } from './tree_engine_error'
import type { TreeQuery, TreeQueryInput, TreeQueryKind } from './tree_queries'
import { TreeQueryEngine } from './tree_query_engine'

const engine = new TreeQueryEngine(fictionalSnapshot())

/** A question from somebody the tree does not have, that many steps below one of its persons. */
const askAs = <K extends TreeQueryKind>(
  viewerDescends: DescendantViewer,
  kind: K,
  input: TreeQueryInput<K>
) =>
  engine.answer<K>({
    ...{ ...input, kind, viewerId: DEVICE_VIEWER_ID, viewerDescends },
  } as unknown as TreeQuery<K>)

const code = (ask: () => unknown) => {
  try {
    ask()
    return null
  } catch (error) {
    return treeEngineErrorCode(error)
  }
}

const childOfDad = below('dad', 1)
const grandchildOfGrandpa = below('grandpa', 2)

describe('a viewer who is not in the tree', () => {
  const kinshipOf = (viewer: DescendantViewer, personId: string) =>
    askAs(viewer, 'person', { personId }).kinship

  it('test_a_descendant_of_a_person_sees_that_person_as_a_parent', () => {
    expect(kinshipOf(childOfDad, 'dad')).toMatchObject({
      value: { kind: 'ancestor', generations: 1 },
      label: { es: 'padre', en: 'father' },
    })
    expect(kinshipOf(childOfDad, 'grandma').label).toEqual({ es: 'abuela', en: 'grandmother' })
    // The children the tree has of that parent are brothers and sisters.
    expect(kinshipOf(childOfDad, 'brother').value).toEqual({ kind: 'sibling', half: false })
    expect(kinshipOf(childOfDad, 'root').label.es).toBe('hermana')
  })

  it('test_a_grandchild_has_an_unnamed_relative_in_between', () => {
    const fan = askAs(grandchildOfGrandpa, 'ancestorFan', { generations: 2 })
    const at = (position: number) => fan.persons[fan.person[position - 1]]

    expect(at(1)).toMatchObject({ id: DEVICE_VIEWER_ID, name: '', living: true })
    // "My mother's father": she is in the mother's place, and nobody is put in the father's.
    expect(fan.person[2 - 1]).toBe(-1)
    expect(at(3)).toMatchObject({ id: relativeBetweenId(1), name: '', living: true })
    expect(at(3).year).toBeNull()
    expect(at(6)).toMatchObject({ id: 'grandpa', name: 'Íñigo Glimworth' })
    expect(kinshipOf(grandchildOfGrandpa, 'grandpa').label).toEqual({
      es: 'abuelo',
      en: 'grandfather',
    })
    expect(kinshipOf(grandchildOfGrandpa, 'dad').label.es).toBe('tío')
  })

  it.each([
    [['mother', 'father'], 'maternal', 'mothersFather'],
    [['father', 'father'], 'paternal', 'fathersFather'],
  ] as const)(
    'test_an_ancestor_is_on_the_side_the_viewer_named_and_on_no_other: %j',
    (line, side, branch) => {
      const viewer = { personId: 'grandpa', line, partnerId: null }

      expect(kinshipOf(viewer, 'grandpa').value).toMatchObject({ kind: 'ancestor', side })
      expect(kinshipOf(viewer, 'founder').value).toMatchObject({ kind: 'ancestor', side })
      expect(askAs(viewer, 'grandparentReach', {}).map((reach) => reach.branch)).toEqual([branch])
    }
  )

  it('test_a_grandchild_of_a_couple_of_the_tree_has_the_lines_of_both', () => {
    const viewer = below('grandpa', 2, 'grandma')
    const fan = askAs(viewer, 'ancestorFan', { generations: 2 })
    const at = (position: number) => fan.persons[fan.person[position - 1]]?.id

    // My mother's father and my mother's mother: one relative in between, and the two of them.
    expect([at(2), at(3), at(6), at(7)]).toEqual([
      undefined,
      relativeBetweenId(1),
      'grandpa',
      'grandma',
    ])
    expect(kinshipOf(viewer, 'grandma').label).toEqual({ es: 'abuela', en: 'grandmother' })
    expect(askAs(viewer, 'viewer', {}).ancestors.map(({ id }) => id)).toEqual([
      'grandpa',
      'grandma',
    ])
    expect(askAs(viewer, 'summary', {}).stats.distinctAncestors).toBe(
      // Grandpa, grandma, and above grandpa the founder, the undated one and the myth.
      5
    )
  })

  it('test_the_ancestor_the_viewer_named_comes_first_of_the_two', () => {
    const { ancestors } = askAs(below('mum', 1, 'dad'), 'viewer', {})

    expect(ancestors.map(({ id }) => id)).toEqual(['mum', 'dad'])
    expect(askAs(below('dad', 1), 'viewer', {}).ancestors.map(({ id }) => id)).toEqual(['dad'])
    // Nobody typed the name of somebody the tree does not have.
    expect(askAs(below('dad', 1), 'viewer', {}).viewerGivenName).toBe('')
    expect(engine.answer({ kind: 'viewer', viewerId: 'dad' }).ancestors).toEqual([])
  })

  it('test_the_root_of_the_tree_is_a_cousin_of_a_grandchild_of_a_shared_grandparent', () => {
    expect(kinshipOf(grandchildOfGrandpa, 'root')).toMatchObject({
      value: { kind: 'cousinOrOther', up: 2, down: 2 },
      label: { es: 'prima hermana', en: '1st cousin' },
    })
  })

  it('test_a_great_grandchild_has_two_relatives_in_between', () => {
    const viewer = below('founder', 3)
    const { persons } = askAs(viewer, 'longestLines', { ranking: 'total', limit: 1 }).overall[0]

    expect(persons.slice(0, 4).map(({ id }) => id)).toEqual([
      DEVICE_VIEWER_ID,
      relativeBetweenId(1),
      relativeBetweenId(2),
      'founder',
    ])
    expect(kinshipOf(viewer, 'founder').label.es).toBe('bisabuelo')
  })

  it('test_the_relative_in_between_is_never_a_line_end_and_has_no_page', () => {
    const viewer = {
      personId: 'grandma',
      line: ['father', 'father', 'mother'],
      partnerId: null,
    } as const
    const summary = askAs(viewer, 'lineEnds', {})
    const lists = (['ends', 'halfOpen'] as const).map((list) =>
      askAs(viewer, 'lineEndsPage', { list, branch: null, page: 0 })
    )

    // Above the viewer there is nobody but two relatives nobody recorded, and the end of their line.
    expect(lists.map(({ rows }) => rows.map(({ id }) => id))).toEqual([['grandma'], []])
    expect([summary.ends, summary.halfOpen]).toEqual([1, 0])
    expect(summary.grandparents.map(({ ends, halfOpen }) => ends + halfOpen)).toEqual([1, 0, 0, 0])

    for (const personId of [relativeBetweenId(1), relativeBetweenId(2), DEVICE_VIEWER_ID]) {
      expect(
        code(() => askAs(viewer, 'person', { personId })),
        personId
      ).toBe('E_UNKNOWN_PERSON')
      expect(askAs(viewer, 'persons', { personIds: [personId, 'dad'] })).toHaveLength(1)
      expect(code(() => askAs(viewer, 'cardAncestor', { personId }))).toBe('E_UNKNOWN_PERSON')
    }
    for (const personId of [relativeBetweenId(1), relativeBetweenId(2)]) {
      expect(code(() => askAs(viewer, 'ancestorFan', { generations: 2, centreId: personId }))).toBe(
        'E_UNKNOWN_PERSON'
      )
      expect(
        code(() => askAs(viewer, 'familyTree', { focusId: personId, generations: 3, open: [] }))
      ).toBe('E_UNKNOWN_PERSON')
    }
  })

  it('test_the_family_tree_has_no_gap_for_a_parent_of_somebody_the_tree_does_not_have', () => {
    const viewer = {
      personId: 'mum',
      line: ['father', 'mother', 'mother'],
      partnerId: null,
    } as const
    const ask = { focusId: DEVICE_VIEWER_ID, generations: 5, open: [] }
    const { slots, persons } = askAs(viewer, 'familyTree', ask)
    const childOf = ({ child }: (typeof slots)[number]) => persons[slots[child]?.person]?.id
    const gapsOf = (kind: string) => slots.filter((slot) => slot.kind === kind).map(childOf)

    // Nobody recorded the mother of mum or of her father: gaps of the tree, the only ones said.
    expect(gapsOf('unknown')).toEqual(['mum', 'mumsDad'])
    // The other parent of "you" and of each relative in between is not a gap that anybody left.
    expect(gapsOf('outside')).toEqual([
      DEVICE_VIEWER_ID,
      relativeBetweenId(1),
      relativeBetweenId(2),
    ])
    expect(gapsOf('end')).not.toContain(DEVICE_VIEWER_ID)
    // What opens above a place says the same.
    const { families } = askAs(viewer, 'familyTreeBranches', {
      ...{ focusId: DEVICE_VIEWER_ID, from: ['1'], generations: 2, to: null },
    })
    expect(families.flatMap(({ parents }) => parents.map(({ kind }) => kind))).toContain('outside')
    // Somebody of the tree has the gaps they always had.
    const own = engine.answer({ kind: 'familyTree', viewerId: 'root', ...ask, focusId: 'root' })
    expect(own.slots.some(({ kind }) => (kind as string) === 'outside')).toBe(false)
  })

  it('test_a_surname_the_tree_cannot_have_is_outside_it_and_no_gap_that_somebody_could_fill', () => {
    // "My father's mother is mum": her father is in the tree, and nobody recorded her mother.
    const viewer = { personId: 'mum', line: ['father', 'mother'], partnerId: null } as const
    const missing = (level: 1 | 2 | 3) =>
      askAs(viewer, 'surnameOrder', { level }).surnames.map(
        ({ surname, missing: why }) => surname ?? why
      )

    // The relative in between and the other parent: not in the tree, and nobody is asked for them.
    expect(missing(1)).toEqual(['outside', 'outside'])
    expect(missing(2)).toEqual(['outside', 'outside', 'Ñandrél', 'outside'])
    // Above mum the tree has gaps of its own: her mother, whom somebody could add.
    expect(missing(3)).toEqual([
      ...['outside', 'outside', 'Ñandrél', 'outside'],
      ...['outside', 'outside', 'person', 'outside'],
    ])
    expect(askAs(viewer, 'surnameOrder', { level: 2 })).toMatchObject({ hasGapsToFill: false })
    expect(askAs(viewer, 'surnameOrder', { level: 3 })).toMatchObject({ hasGapsToFill: true })
    // For somebody of the tree every gap is one that somebody could fill.
    const own = engine.answer({ kind: 'surnameOrder', viewerId: 'mum', level: 1 })
    expect(own.surnames.map(({ surname, missing: why }) => surname ?? why)).toEqual([
      ...['Ñandrél', 'person'],
    ])
    expect(own.hasGapsToFill).toBe(true)
    expect(engine.answer({ kind: 'surnameOrder', viewerId: 'root', level: 1 }).hasGapsToFill).toBe(
      false
    )
  })

  it('test_the_surname_of_a_grandparent_outside_the_tree_is_not_one_that_nobody_knows', () => {
    const why = (viewer: DescendantViewer) =>
      Object.fromEntries(
        askAs(viewer, 'surnameThreads', {}).map(({ owner, surname, missing }) => [
          owner,
          surname ?? missing,
        ])
      )

    // A child of mum: her father is a grandfather, and nobody recorded her mother.
    expect(why({ personId: 'mum', line: ['mother'], partnerId: null })).toEqual({
      ...{ viewer: 'outside', fathersFather: 'outside', fathersMother: 'outside' },
      ...{ mothersFather: 'Ñandrél', mothersMother: 'person' },
    })
    // A grandchild: one grandparent is hers, and the other three are nobody the tree lost.
    expect(why({ personId: 'mum', line: ['father', 'mother'], partnerId: null })).toEqual({
      ...{ viewer: 'outside', fathersFather: 'outside', fathersMother: 'Ñandrél' },
      ...{ mothersFather: 'outside', mothersMother: 'outside' },
    })
  })

  it('test_nobody_of_the_device_is_found_by_a_search_or_counted_in_the_tree', () => {
    const summary = askAs(grandchildOfGrandpa, 'summary', {})

    expect(summary.viewer).toMatchObject({ id: DEVICE_VIEWER_ID, name: '', living: true })
    expect(askAs(grandchildOfGrandpa, 'search', { text: 'device', limit: 20 })).toEqual([])
    expect(askAs(grandchildOfGrandpa, 'search', { text: 'between', limit: 20 })).toEqual([])
    expect(askAs(grandchildOfGrandpa, 'surnames', { like: null, limit: 50 })).toEqual(
      engine.answer({ kind: 'surnames', viewerId: 'root', like: null, limit: 50 })
    )
  })

  it('test_the_closest_family_of_a_device_only_viewer_is_made_of_persons_of_the_tree', () => {
    const nearest = askAs(grandchildOfGrandpa, 'nearest', { limit: 4 })

    // Not "you" and not the relative in between, who cannot be chosen: the grandfather first.
    expect(nearest.map(({ id }) => id)).toEqual(['grandpa', 'dad', 'founder', 'root'])
    expect(nearest.map(({ kinship }) => kinship.label.es)).toEqual([
      ...['abuelo', 'tío', 'bisabuelo', 'prima hermana'],
    ])
    expect(askAs(grandchildOfGrandpa, 'nearest', { limit: 50 })).toHaveLength(12)
  })

  it('test_the_served_tree_answers_as_before_once_the_viewer_is_one_of_its_persons', () => {
    const before = JSON.stringify(engine.answer({ kind: 'summary', viewerId: 'root' }))

    askAs(childOfDad, 'summary', {})
    askAs(grandchildOfGrandpa, 'person', { personId: 'grandpa' })

    expect(JSON.stringify(engine.answer({ kind: 'summary', viewerId: 'root' }))).toBe(before)
    const grandpa = engine.answer({ kind: 'person', viewerId: 'root', personId: 'grandpa' })
    expect(grandpa.children.map(({ id }) => id)).toEqual(['dad'])
    expect(code(() => engine.answer({ kind: 'summary', viewerId: DEVICE_VIEWER_ID }))).toBe(
      'E_UNKNOWN_PERSON'
    )
  })

  it('test_an_ancestor_the_tree_does_not_have_places_nobody', () => {
    expect(code(() => askAs(below('stranger', 1), 'summary', {}))).toBe('E_UNKNOWN_PERSON')
  })

  it('test_the_viewer_counts_as_living_whatever_the_tree_shows', () => {
    const viewerDescends = below('founder', 2)
    const facts = askAs(viewerDescends, 'cardFacts', {})
    const alive = askAs(viewerDescends, 'aliveInYear', { untilYear: 2026, year: 2000, page: 0 })
    const child = engine.answer({ kind: 'timeline', viewerId: 'grandpa', untilYear: 2026 })

    expect(facts.cast.viewerIsLiving).toBe(true)
    // Neither the viewer nor the relative in between has a life to draw, and neither is an
    // ancestor whose dates are missing: the count is that of a child of the same ancestor.
    expect(alive.rows.map(({ id }) => id)).toEqual([])
    expect(askAs(viewerDescends, 'timeline', { untilYear: 2026 })).toMatchObject({
      range: child.range,
      undated: child.undated,
    })
  })

  it('test_switching_to_a_device_only_viewer_stays_within_its_budget', () => {
    const tree = syntheticTree({
      ...{ personCount: 100_000, depth: 150, spineLength: 600, collapseRate: 0.3 },
    })
    const snapshot = fictionalSnapshot(tree)
    let large!: TreeQueryEngine
    const { index } = cpuMsInTurns(1, () => ({
      index: () => (large = new TreeQueryEngine(snapshot)),
    }))
    const who = (viewerDescends: DescendantViewer) =>
      large.answer({ kind: 'viewer', viewerId: DEVICE_VIEWER_ID, viewerDescends })
    // Another ancestor each time, as when somebody changes their answer: nothing is kept for them.
    let asked = 0
    const next = (steps: 1 | 2 | 3): DescendantViewer =>
      below(tree.persons[(asked++ * 7919) % tree.persons.length].id, steps)
    const turns = cpuMsInTurns(7, () => ({
      child: () => who(next(1)),
      greatGrandchild: () => who(next(3)),
      // What the same question costs for somebody of the tree: nothing to place.
      relative: () => large.answer({ kind: 'viewer', viewerId: next(1).personId }),
    }))
    const [child, greatGrandchild, relative] = [
      turns.child[0],
      turns.greatGrandchild[0],
      turns.relative[0],
    ]

    console.info(
      `100,000 persons: index ${index[0].toFixed(0)} ms, a child ${child.toFixed(1)} ms, ` +
        `a great-grandchild ${greatGrandchild.toFixed(1)} ms, a relative ${relative.toFixed(2)} ms`
    )
    expect(who(next(2)).viewer.id).toBe(DEVICE_VIEWER_ID)
    // A few arrays are copied; the tree is neither decoded nor put in order again.
    expect(Math.max(child, greatGrandchild)).toBeLessThan(SWITCH_BUDGET_MS)
    // And whatever the machine: far from what indexing the same tree costs on it.
    expect(Math.max(child, greatGrandchild)).toBeLessThan(index[0] / 10)
  })
})

/**
 * CPU time to place a viewer below a person of 100,000, on the cheapest of seven rounds.
 * Measured on a laptop: 7 to 8 ms alone and 8 to 18 ms inside the whole suite. A measured
 * value is a quarter of its limit at most, because a shared runner is three times slower
 * (`docs/LESSONS.md`, 2026-12-23): four times the 18 ms, rounded up.
 */
const SWITCH_BUDGET_MS = 80
