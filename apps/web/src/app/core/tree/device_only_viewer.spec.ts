import { cpuMsInTurns, syntheticTree } from '@monkiroots/shared/testing'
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

const childOfDad = { personId: 'dad', steps: 1 } as const
const grandchildOfGrandpa = { personId: 'grandpa', steps: 2 } as const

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
    expect(at(2)).toMatchObject({ id: relativeBetweenId(1), name: '', living: true })
    expect(at(2).year).toBeNull()
    expect(at(4)).toMatchObject({ id: 'grandpa', name: 'Íñigo Glimworth' })
    expect(kinshipOf(grandchildOfGrandpa, 'grandpa').label).toEqual({
      es: 'abuelo',
      en: 'grandfather',
    })
    expect(kinshipOf(grandchildOfGrandpa, 'dad').label.es).toBe('tío')
  })

  it('test_the_root_of_the_tree_is_a_cousin_of_a_grandchild_of_a_shared_grandparent', () => {
    expect(kinshipOf(grandchildOfGrandpa, 'root')).toMatchObject({
      value: { kind: 'cousinOrOther', up: 2, down: 2 },
      label: { es: 'prima hermana', en: '1st cousin' },
    })
  })

  it('test_a_great_grandchild_has_two_relatives_in_between', () => {
    const viewer = { personId: 'founder', steps: 3 } as const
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
    const viewer = { personId: 'grandma', steps: 3 } as const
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
    expect(code(() => askAs({ personId: 'stranger', steps: 1 }, 'summary', {}))).toBe(
      'E_UNKNOWN_PERSON'
    )
  })

  it('test_the_viewer_counts_as_living_whatever_the_tree_shows', () => {
    const viewerDescends = { personId: 'founder', steps: 2 } as const
    const facts = askAs(viewerDescends, 'cardFacts', {})
    const alive = askAs(viewerDescends, 'aliveInYear', { untilYear: 2026, year: 2000, page: 0 })
    const child = engine.answer({ kind: 'timeline', viewerId: 'grandpa', untilYear: 2026 })

    expect(facts.cast.viewerIsLiving).toBe(true)
    // Neither the viewer nor the relative in between has a life to draw: one more without a date.
    expect(alive.rows.map(({ id }) => id)).toEqual([])
    expect(askAs(viewerDescends, 'timeline', { untilYear: 2026 })).toMatchObject({
      range: child.range,
      undated: child.undated + 1,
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
    const next = (steps: DescendantViewer['steps']): DescendantViewer => ({
      personId: tree.persons[(asked++ * 7919) % tree.persons.length].id,
      steps,
    })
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
    expect(Math.max(child, greatGrandchild)).toBeLessThan(40)
    expect(Math.max(child, greatGrandchild)).toBeLessThan(index[0] / 10)
  })
})
