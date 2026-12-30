import { test } from '@japa/runner'
import { buildTreeGraph, decodeSnapshot, treeStats } from '@monkiroots/shared'
import type { LivingPolicy, ParentLink, TreeData } from '@monkiroots/shared'
import { smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { buildImport } from '#domain/tree_import/build_import'
import { buildServedSnapshot } from '#domain/tree_import/build_served_snapshot'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'
import { countWarnings } from '#domain/tree_import/import_warning'

const preferredFather = (childId: string, parentId: string): ParentLink => ({
  childId,
  parentId,
  role: 'father',
  lineage: 'unknown',
  preferred: true,
})

test.group('Build import', () => {
  test('test_the_tree_takes_the_name_and_the_root_it_is_given', ({ assert }) => {
    const source = smallTree({ a: { father: 'b' }, b: {} })

    const { tree, stats, warnings } = buildImport(source, { treeName: 'Fizz', rootPersonId: 'b' })

    assert.equal(tree.name, 'Fizz')
    assert.equal(tree.rootPersonId, 'b')
    assert.equal(stats.distinctAncestors, 0)
    assert.deepEqual(warnings, [])
  })

  test('test_a_root_that_is_not_in_the_file_is_an_error', ({ assert }) => {
    const build = () => buildImport(smallTree({ a: {} }), { treeName: '', rootPersonId: 'z' })

    assert.throws(build, 'The file does not have the root person')
  })

  test('test_two_persons_with_one_id_are_an_error', ({ assert }) => {
    const source = smallTree({ a: {} })
    source.persons.push(source.persons[0])

    assert.throws(
      () => buildImport(source, { treeName: '', rootPersonId: 'a' }),
      'Two persons of the file share one id'
    )
  })

  test('test_the_generations_are_counted_after_the_cycles_are_cut_and_on_any_line', ({
    assert,
  }) => {
    // The root is alone: the long line goes up through mothers beside it.
    const line = (generations: number, last: object) =>
      smallTree({
        root: {},
        ...Object.fromEntries(
          Array.from({ length: generations }, (_, n) => [`n${n}`, { mother: `n${n + 1}` }])
        ),
        [`n${generations}`]: last,
      })
    const build = (source: TreeData) => buildImport(source, { treeName: '', rootPersonId: 'root' })

    assert.lengthOf(build(line(1000, { father: 'n0' })).warnings, 1)
    assert.throws(() => build(line(1001, {})), /more than 1,000 generations/)
  })

  test('test_the_built_tree_has_no_cycle_left_to_cut', ({ assert }) => {
    const source = syntheticTree({ personCount: 500, cycles: 3 })

    const { tree, stats, warnings } = buildImport(source, {
      treeName: 'Fizz',
      rootPersonId: source.rootPersonId,
    })

    const cuts = warnings.filter(({ kind }) => kind === 'cycle_cut')
    assert.isAtLeast(cuts.length, 3)
    assert.lengthOf(tree.parentLinks, source.parentLinks.length - cuts.length)
    const graph = buildTreeGraph(tree)
    assert.deepEqual(graph.cycleWarnings, [])
    assert.deepEqual(stats, treeStats(graph, tree.rootPersonId))
  })

  test('test_a_couple_listed_the_other_way_round_is_stored_as_recorded_and_read_right', ({
    assert,
  }) => {
    const source = smallTree({
      a: { father: 'granny', mother: 'gramps' },
      granny: { gender: 'female' },
      gramps: { gender: 'male' },
    })

    const { tree } = buildImport(source, { treeName: '', rootPersonId: 'a' })
    const { fatherOf, motherOf, persons } = buildTreeGraph(tree)

    assert.deepEqual(tree.parentLinks, source.parentLinks)
    assert.equal(persons[fatherOf[0]].id, 'gramps')
    assert.equal(persons[motherOf[0]].id, 'granny')
  })

  test('test_a_parent_promoted_by_a_cut_cannot_bring_a_cycle_back', ({ assert }) => {
    // Both fathers of `b` descend from `b`; the second one waits behind the first.
    const source = smallTree(
      { a: { father: 'b' }, c: { father: 'b' } },
      { links: [preferredFather('b', 'a'), preferredFather('b', 'c')] }
    )

    const { tree, warnings } = buildImport(source, { treeName: '', rootPersonId: 'a' })

    assert.deepEqual(countWarnings(warnings), { 'cycle_cut.back_edge': 2 })
    assert.deepEqual(buildTreeGraph(tree).cycleWarnings, [])
  })

  test('test_skipped_entries_and_dangling_references_become_warnings', ({ assert }) => {
    const event = { year: 1700, formal: null, original: '1700', placeId: 'gone' }
    const source = smallTree(
      { a: { born: event } },
      {
        links: [preferredFather('a', 'gone')],
        couples: [{ person1Id: 'a', person2Id: 'gone', marriage: event }],
      }
    )

    const { warnings } = buildImport(source, {
      treeName: '',
      rootPersonId: 'a',
      skipped: { person: 2 },
    })

    assert.deepEqual(countWarnings(warnings), {
      'skipped_entries.person': 2,
      'dangling_references.parent': 1,
      'dangling_references.couple': 1,
      'dangling_references.place': 2,
    })
  })

  test('test_a_living_person_carries_no_titles_occupations_or_other_names ({$self})')
    .with(['full', 'name_only', 'hidden'] satisfies LivingPolicy[])
    .run(({ assert }, policy) => {
      const person = (id: string, living?: unknown) => ({
        id,
        living,
        names: [
          { preferred: true, nameForms: [{ fullText: `Zorvan ${id}` }] },
          { nameForms: [{ fullText: `Quimbo ${id}` }] },
        ],
        facts: [
          { type: 'http://example.com/v1/TitleOfNobility', value: `Duke ${id}` },
          { type: 'http://gedcomx.org/Occupation', value: `Baker ${id}` },
        ],
      })
      const { tree } = parseTreeSource({
        format: 'gedcomx-fs-export',
        version: 1,
        rootPersonId: 'alive',
        // Only an explicit "no" makes somebody deceased.
        persons: [
          person('alive', true),
          person('unsaid'),
          person('odd', 'no'),
          person('gone', false),
        ],
        preferredParents: [],
      })

      const wire = JSON.stringify(buildServedSnapshot(tree, policy, '2001-01-01T00:00:00Z'))

      for (const id of ['alive', 'unsaid', 'odd', 'gone']) {
        const isTold = policy === 'full' || id === 'gone'
        for (const text of [`Duke ${id}`, `Baker ${id}`, `Quimbo ${id}`]) {
          assert.equal(wire.includes(text), isTold, text)
        }
      }
    })

  test('test_a_snapshot_that_does_not_decode_is_never_built', ({ assert }) => {
    const absurd = smallTree({ me: { born: 9000 }, dad: { born: 12_000 } })

    assert.throws(
      () => buildServedSnapshot(absurd, 'full', '2001-01-01T00:00:00Z'),
      /cannot be read back/
    )
    assert.throws(() => buildServedSnapshot(syntheticTree(), 'full', 'now'), /cannot be read back/)
  })

  test('test_a_served_snapshot_is_always_redacted ({$self})')
    .with(['name_only', 'hidden'] satisfies LivingPolicy[])
    .run(({ assert }, policy) => {
      const source = syntheticTree({ personCount: 300, livingGenerations: 3 })

      const served = decodeSnapshot(buildServedSnapshot(source, policy, '2001-01-01T00:00:00Z'))

      const living = served.persons.filter((person) => person.living)
      assert.isAbove(living.length, 3)
      for (const person of living) {
        assert.isNull(person.birth)
        assert.isNull(person.death)
        assert.equal(person.displayName === '', policy === 'hidden')
      }
    })
})
