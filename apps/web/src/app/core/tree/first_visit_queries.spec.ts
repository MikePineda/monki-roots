import { redactLiving, type TreeData, type VisitorSide } from '@monkiroots/shared'
import { below } from '../../../testing/descendants-of'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { visitingFamily } from '../../../testing/visiting-family'
import { DEVICE_VIEWER_ID, isDeviceOnly } from '../../domain/tree/device_only_person'
import type { TreeQuery, TreeQueryInput, TreeQueryKind } from './tree_queries'
import type { ParentSuggestion } from './tree_view_models'
import { TreeQueryEngine } from './tree_query_engine'

const engineOf = (tree: TreeData = visitingFamily()) => new TreeQueryEngine(fictionalSnapshot(tree))
const asker =
  (engine: TreeQueryEngine, viewer: object = { viewerId: 'root' }) =>
  <K extends TreeQueryKind>(kind: K, input: TreeQueryInput<K>) =>
    engine.answer<K>({ ...input, kind, ...viewer } as unknown as TreeQuery<K>)

const side = <S extends VisitorSide>(of: S) => of
const uncle = { name: 'Tavrik Glimworth', side: side('paternal'), limit: 8, page: 0 }
const sibling = {
  ...{ name: 'Dorvan Glimworth Ñandrél', side: side('both'), limit: 8, page: 0 },
  ...{ thisYear: 2026, except: null },
}

/** Everybody a suggestion offers as a parent, or asks about beside one. */
const offered = ({ person, partner, beside }: ParentSuggestion) =>
  [person, partner, ...beside].flatMap((one) => (one === null ? [] : [one.id]))

describe('what the worker answers on a first visit', () => {
  it('test_the_sides_are_those_of_the_root_whoever_looks_at_the_tree', () => {
    const engine = engineOf()
    const fromTheRoot = asker(engine)('sides', {})

    expect(fromTheRoot).toMatchObject({
      paternal: {
        ...{ side: 'paternal', parent: { id: 'dad' } },
        ...{ grandfather: { id: 'grandpa' }, grandmother: { id: 'grandma' } },
        title: { kind: 'surname', surname: 'Glimworth' },
      },
      maternal: { parent: { id: 'mum' }, title: { kind: 'surname', surname: 'Ñandrél' } },
    })
    expect(asker(engine, { viewerId: 'farCousin' })('sides', {})).toEqual(fromTheRoot)
    expect(
      asker(engine, { viewerId: DEVICE_VIEWER_ID, viewerDescends: below('uncle', 1) })('sides', {})
    ).toEqual(fromTheRoot)
  })

  it('test_a_typed_name_finds_the_living_who_may_be_that_person', () => {
    const { candidates, total, livingAreNamed } = asker(engineOf())('whoMayBe', uncle)

    expect(candidates.map(({ person, onSide }) => [person.id, onSide])).toEqual([
      ['uncle', true],
      ['farCousin', false],
    ])
    expect([total, livingAreNamed]).toEqual([2, true])
  })

  it('test_a_typed_name_finds_whose_child_somebody_new_may_be', () => {
    const { suggestions, total } = asker(engineOf())('parentsMayBe', sibling)

    expect(suggestions[0]).toMatchObject({
      kind: 'couple',
      person: { id: 'dad' },
      partner: { id: 'mum' },
      viewer: { personId: 'dad', line: ['father'], partnerId: 'mum' },
    })
    expect(total).toBeGreaterThan(0)
  })

  it('test_nobody_of_a_device_is_ever_offered', () => {
    const engine = engineOf()
    // A child of the uncle whom the tree does not have, and who looks at it from this device.
    const fromOutside = asker(engine, {
      ...{ viewerId: DEVICE_VIEWER_ID, viewerDescends: below('uncle', 2) },
    })
    const fromTheRoot = asker(engine)
    const everybody = {
      ...{ name: 'Tavrik Glimworth Skrindle', side: side('unknown'), limit: 1000, page: 0 },
    }

    // The viewer of a device is alive, and the relative in between could be anybody's parent.
    expect(fromOutside('viewer', {}).viewer.id).toBe(DEVICE_VIEWER_ID)
    for (const typed of [uncle, everybody]) {
      expect(fromOutside('whoMayBe', typed)).toEqual(fromTheRoot('whoMayBe', typed))
      const parents = { ...typed, thisYear: 2026, except: null }
      expect(fromOutside('parentsMayBe', parents)).toEqual(fromTheRoot('parentsMayBe', parents))
    }
    const told = JSON.stringify([
      fromOutside('whoMayBe', everybody),
      fromOutside('parentsMayBe', { ...everybody, thisYear: 2026, except: null }),
      fromOutside('sides', {}),
    ])
    const ids = [...told.matchAll(/"(?:id|personId|partnerId)":"([^"]+)"/g)].map(([, id]) => id)
    expect(ids.length).toBeGreaterThan(10)
    expect(ids.filter(isDeviceOnly)).toEqual([])
  })

  it('test_a_tree_that_hides_the_names_of_the_living_matches_nobody_and_says_so', () => {
    const ask = asker(engineOf(redactLiving(visitingFamily(), 'hidden')))

    expect(ask('whoMayBe', uncle)).toEqual({
      ...{ candidates: [], total: 0, page: 0 },
      livingAreNamed: false,
    })
    // The dead keep their names, and may still be the parents of somebody alive.
    expect(
      ask('parentsMayBe', { ...sibling, name: 'Dorvan Glimworth Skrindle' }).suggestions[0]
    ).toMatchObject({ kind: 'couple', person: { id: 'grandpa' }, partner: { id: 'grandma' } })
  })

  it('test_a_tree_that_names_the_living_without_their_dates_still_finds_them', () => {
    const ask = asker(engineOf(redactLiving(visitingFamily(), 'name_only')))

    expect(ask('whoMayBe', uncle).candidates.map(({ person }) => person.id)).toEqual([
      'uncle',
      'farCousin',
    ])
    expect(ask('parentsMayBe', sibling).suggestions[0]).toMatchObject({ person: { id: 'dad' } })
  })

  it('test_another_legend_cutoff_changes_who_may_be_a_parent', () => {
    const engine = engineOf()
    const child = { ...sibling, name: 'Dorvan Glimworth Tarnablix' }
    const offered = (legendCutoffYear?: number) =>
      asker(engine, { viewerId: 'root', legendCutoffYear })('parentsMayBe', child).suggestions.map(
        ({ kind, person }) => `${kind} ${person.id}`
      )

    expect(offered()[0]).toBe('couple greatGrandpa')
    expect(offered(1900)).not.toContain('couple greatGrandpa')
    expect(offered()[0]).toBe('couple greatGrandpa')
  })

  it('test_a_page_and_whoever_is_left_out_come_with_the_question', () => {
    const ask = asker(engineOf())
    const one = { ...sibling, name: 'Dorvan Glimworth Zandrobar', limit: 1 }
    const first = ask('parentsMayBe', one)
    const second = ask('parentsMayBe', { ...one, page: 1 })
    const firstId = first.suggestions[0].person.id

    expect([first.page, second.page, first.total]).toEqual([0, 1, second.total])
    expect(second.suggestions[0].person.id).not.toBe(firstId)
    // Whoever the visitor has just said they are is nobody's parent here.
    const without = ask('parentsMayBe', { ...one, limit: 50, except: firstId })
    expect(without.total).toBeLessThan(first.total)
    expect(without.suggestions.flatMap(offered)).not.toContain(firstId)
    expect(ask('whoMayBe', { ...uncle, limit: 1, page: 1 }).candidates).toMatchObject([
      { person: { id: 'farCousin' } },
    ])
  })

  it('test_the_year_of_today_comes_with_the_question', () => {
    const ask = asker(engineOf())
    const old = { ...sibling, name: 'Dorvan Ombravel Fizzlemoor' }
    const couples = (thisYear: number) =>
      ask('parentsMayBe', { ...old, thisYear }).suggestions.filter(({ kind }) => kind === 'couple')

    expect(couples(2026)).toEqual([])
    expect(couples(1800)).toMatchObject([{ person: { id: 'oldPa' }, partner: { id: 'oldMa' } }])
  })
})
