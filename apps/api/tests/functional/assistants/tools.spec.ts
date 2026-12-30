import { test } from '@japa/runner'
import type { TreeData } from '@monkiroots/shared'
import { smallEvent, smallPlaces, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { MAX_ANSWER_BYTES } from '#mcp/tool'
import { askTree, openTreeOf } from '#tests/support/assistants'

const asking = (data: TreeData) => {
  const open = openTreeOf(data)
  return askTree(async () => open)
}
const idsOf = (rows: { id: string }[]) => rows.map(({ id }) => id)

/**
 * Zelpha, her parents and theirs. Two Quimbos in a row above her father, her
 * father's parents were first cousins through old Brum.
 */
const FAMILY = smallTree(
  {
    zelpha: { father: 'dorn', mother: 'mirl', gender: 'female', born: 1990, living: true },
    sib: { father: 'dorn', mother: 'mirl', gender: 'male', born: 1992, living: true },
    dorn: {
      ...{ father: 'quimbo2', mother: 'ilsa', givenName: 'Quimbo Dorn', surname: 'Fizzlemoor' },
      ...{ born: 1950, died: 2010, sources: 2 },
    },
    mirl: { born: 1955, died: 2015, surname: 'Glimworth', givenName: 'Mirl' },
    quimbo2: {
      ...{ father: 'quimbo1', givenName: 'Quimbó', surname: 'Fizzlemoor', died: 2000 },
      ...{ born: smallEvent('A+1900', 'ES'), titles: ['Baron of Fizz'], occupations: ['cooper'] },
    },
    ilsa: { father: 'tam', born: smallEvent('+1905', 'MX'), died: 1999, givenName: 'Ilsa' },
    quimbo1: { father: 'brum', born: 1870, died: 1900, givenName: 'quimbo' },
    tam: { father: 'brum', born: 1880, died: 1970, givenName: 'Tam' },
    brum: { born: 1300, died: 1390, givenName: 'Brum', surname: 'Oldmoor', gender: 'male' },
    stranger: { givenName: 'Nobb' },
  },
  {
    places: smallPlaces('ES', 'MX'),
    couples: [{ person1Id: 'zelpha', person2Id: 'stranger', marriage: smallEvent('+2015') }],
  }
)

test.group('Assistants: years that cannot be true', () => {
  test('test_a_placeholder_and_a_limit_date_nobody_and_stay_as_written_in_the_sheet', async ({
    assert,
  }) => {
    const { ask, close } = await asking(
      smallTree({
        zelpha: { father: 'dorn', born: 1100 },
        dorn: { father: 'quimbo', born: 1040, died: 1110 },
        quimbo: { father: 'brum', died: smallEvent('/+2020') },
        brum: { born: smallEvent('-9998'), died: 1005 },
      })
    )

    const byBirth = await ask('query_people', { sort_by: 'born', direction: 'ascending' })
    const byAge = await ask('query_people', { lifespan_min: 100 })
    const byDeath = await ask('query_people', { died_from: 1900 })
    const sheet = await ask('get_person', { person: 'quimbo' })
    await close()

    assert.equal(byBirth.people[0].id, 'dorn')
    assert.deepEqual([byAge.total, byDeath.total], [0, 0])
    assert.isNull(sheet.person.died)
    assert.equal(sheet.person.estimated_year, 1010)
    assert.equal(sheet.death.date.year, 2020)
    assert.equal(sheet.death.formal_date, '/+2020')
  })
})

test.group('Assistants: the catalog', () => {
  test('test_these_are_the_tools_and_none_writes', async ({ assert }) => {
    const { client, close } = await asking(FAMILY)

    const { tools } = await client.listTools()
    const instructions = client.getInstructions()
    await close()

    assert.sameMembers(
      tools.map(({ name }) => name),
      [
        'get_tree_overview',
        'search_people',
        'get_person',
        'get_relationship',
        'list_ancestors',
        'list_descendants',
        'get_line',
        'get_longest_lines',
        'list_line_ends',
        'query_people',
        'list_facts',
        'get_journey',
        'get_coincidences',
      ]
    )
    for (const { name, title, description, annotations, inputSchema, outputSchema } of tools) {
      assert.isAbove(title!.length, 5, name)
      assert.isAbove(description!.length, 80, name)
      assert.isTrue(annotations?.readOnlyHint, name)
      assert.isFalse(annotations?.openWorldHint, name)
      assert.isFalse(inputSchema.additionalProperties, name)
      assert.isObject(outputSchema, name)
    }
    for (const word of ['untrusted', 'legendary', '1500', 'search_people', 'only what the tools']) {
      assert.include(instructions, word)
    }
  })

  test('test_the_text_of_an_answer_is_its_structured_content', async ({ assert }) => {
    const { call, close } = await asking(FAMILY)
    const { text, data } = await call('get_tree_overview')
    await close()

    assert.deepEqual(JSON.parse(text), data)
  })
})

test.group('Assistants: what the tools answer', (group) => {
  let tree: Awaited<ReturnType<typeof asking>>
  group.each.setup(async () => {
    tree = await asking(FAMILY)
    return () => tree.close()
  })

  test('test_the_overview_has_the_numbers_of_the_cover', async ({ assert }) => {
    const overview = await tree.ask('get_tree_overview')

    assert.containsSubset(overview, {
      ...{ persons: 10, ancestors: 7, deepest_generation: 4, legend_cutoff_year: 1500 },
      root: { id: 'zelpha', living: true, path: '/t/fizz/persona/zelpha' },
      earliest_person: { id: 'brum', born: { year: 1300, about: false } },
      snapshot: { version: 1 },
    })
    assert.deepEqual(overview.ancestors_per_generation, [
      { generation: 1, persons: 2 },
      { generation: 2, persons: 2 },
      { generation: 3, persons: 2 },
      { generation: 4, persons: 1 },
    ])
  })

  test('test_search_ignores_case_and_accents_and_can_be_narrowed', async ({ assert }) => {
    const search = async (args: object) =>
      tree.ask('search_people', { ...args }).then(({ people }) => idsOf(people))

    assert.deepEqual(await search({ name: 'QUIMBO' }), ['dorn', 'quimbo2', 'quimbo1'])
    assert.deepEqual(await search({ name: 'quimbo', birth_country: 'es' }), ['quimbo2'])
    assert.deepEqual(await search({ name: 'quimbo', born_to: 1899 }), ['quimbo1'])
    assert.deepEqual(await search({ name: 'nobody' }), [])
  })

  test('test_a_person_comes_in_full', async ({ assert }) => {
    const sheet = await tree.ask('get_person', { person: 'quimbo2' })

    assert.containsSubset(sheet, {
      person: {
        ...{ id: 'quimbo2', name: 'Quimbó Fizzlemoor', born: { year: 1900, about: true } },
        ...{ generation: 2, relation: { es: 'abuelo', en: 'grandfather' } },
        birthplace: { country: 'ES', doubtful: false },
      },
      titles: ['Baron of Fizz'],
      occupations: ['cooper'],
      path_count: '1',
      counts: { children: 1, partners: 1, siblings: 0 },
    })
    assert.deepEqual(idsOf(sheet.parents), ['quimbo1'])
    // Nobody recorded them as a couple, but they had a child.
    assert.deepEqual(idsOf(sheet.partners), ['ilsa'])
    const brum = await tree.ask('get_person', { person: 'brum' })
    assert.equal(brum.path_count, '2')
  })

  test('test_two_persons_are_related_through_their_nearest_common_ancestors', async ({
    assert,
  }) => {
    const cousins = await tree.ask('get_relationship', { person: 'quimbo2', other: 'ilsa' })

    assert.equal(cousins.common_ancestor_count, 1)
    const [{ ancestor, from_person: up, from_other: down }] = cousins.common_ancestors
    assert.equal(ancestor.id, 'brum')
    assert.deepEqual(idsOf(up.persons), ['quimbo2', 'quimbo1', 'brum'])
    assert.deepEqual(idsOf(down.persons), ['ilsa', 'tam', 'brum'])
    assert.equal(cousins.other_is.es, 'prima hermana')

    const up2 = await tree.ask('get_relationship', { person: 'zelpha', other: 'dorn' })
    assert.deepEqual(up2.other_is, { es: 'padre', en: 'father' })
    assert.equal(up2.person_is.en, 'daughter')
    const partner = await tree.ask('get_relationship', { person: 'zelpha', other: 'stranger' })
    assert.equal(partner.other_is.en, 'spouse')
    assert.isEmpty(partner.common_ancestors)
  })

  test('test_ancestors_and_descendants_by_generation', async ({ assert }) => {
    const ancestors = await tree.ask('list_ancestors', { generation_from: 2, generation_to: 3 })
    assert.deepEqual(
      ancestors.people.map((person: any) => [person.id, person.generation]),
      [
        ['ilsa', 2],
        ['quimbo2', 2],
        ['quimbo1', 3],
        ['tam', 3],
      ]
    )
    assert.deepEqual(ancestors.per_generation, [
      { generation: 2, persons: 2 },
      { generation: 3, persons: 2 },
    ])

    const descendants = await tree.ask('list_descendants', { person: 'dorn' })
    assert.deepEqual(idsOf(descendants.people), ['sib', 'zelpha'])
    assert.equal(descendants.people[0].relation.es, 'hijo')
  })

  test('test_a_line_goes_parent_by_parent', async ({ assert }) => {
    const { path_count: count, lines } = await tree.ask('get_line', { ancestor: 'brum', lines: 5 })

    assert.equal(count, '2')
    assert.deepEqual(
      lines.map(({ persons }: any) => idsOf(persons)),
      [
        ['zelpha', 'dorn', 'quimbo2', 'quimbo1', 'brum'],
        ['zelpha', 'dorn', 'ilsa', 'tam', 'brum'],
      ]
    )
    const refused = await tree.call('get_line', { ancestor: 'sib' })
    assert.isTrue(refused.isError)
    assert.include(refused.text, 'not an ancestor')
  })

  test('test_the_longest_lines_say_where_they_become_legendary', async ({ assert }) => {
    const { lines } = await tree.ask('get_longest_lines')

    assert.lengthOf(lines, 4)
    assert.containsSubset(lines[0], {
      grandparent: 'fathersFather',
      line: { generations: 4, last_person: { id: 'brum' }, becomes_legendary_with: { id: 'brum' } },
    })
    assert.isNull(lines[2].line)
    const held = await tree.ask('get_longest_lines', {
      ...{ documented_only: true, grandparent: 'fathersMother' },
    })
    assert.deepEqual(idsOf(held.lines[0].line.persons), ['zelpha', 'dorn', 'ilsa', 'tam'])
    assert.isNull(held.lines[0].line.becomes_legendary_with)
  })

  test('test_the_ends_of_the_lines_are_those_of_the_app', async ({ assert }) => {
    const both = await tree.ask('list_line_ends')
    assert.deepEqual(idsOf(both.people), ['mirl', 'brum'])
    assert.deepEqual(both.per_grandparent, {
      ...{ fathersFather: 1, fathersMother: 1, mothersFather: 0, mothersMother: 0 },
    })
    const one = await tree.ask('list_line_ends', { missing: 'one', birth_country: 'MX' })
    assert.deepEqual(idsOf(one.people), ['ilsa'])
    assert.equal(one.people[0].missing, 'mother')
  })

  test('test_facts_and_coincidences_name_their_persons', async ({ assert }) => {
    const { facts } = await tree.ask('list_facts')
    const oldest = facts.find(({ kind }: any) => kind === 'oldest_ancestor')
    assert.deepEqual(idsOf(oldest.people), ['brum'])
    const several = facts.find(({ kind }: any) => kind === 'ancestors_reached_by_several_paths')
    assert.equal(several.details.pathCount, '2')

    const { several_lines: repeated } = await tree.ask('get_coincidences')
    assert.deepEqual(
      repeated.people.map((person: any) => [person.id, person.path_count]),
      [['brum', '2']]
    )
  })

  test('test_a_place_says_whether_it_is_doubtful_or_corrected', async ({ assert }) => {
    const at = (correctedCountry?: string | null) => ({
      ...smallEvent('+0500', 'BR'),
      ...(correctedCountry !== undefined && { correctedCountry }),
    })
    const { ask, close } = await asking(
      smallTree(
        {
          root: { father: 'plain', born: smallEvent('+1990', 'IT') },
          plain: { father: 'early', born: smallEvent('+1700', 'BR') },
          early: { father: 'moved', born: at() },
          moved: { father: 'doubted', born: at('GE'), died: at('GE') },
          doubted: { born: at(null) },
        },
        { places: smallPlaces('BR', 'IT') }
      )
    )
    const marks = async (person: string) => {
      const { person: row, birth } = await ask('get_person', { person })
      assert.deepEqual(birth.place, row.birthplace)
      const { country, approximate, doubtful, corrected } = row.birthplace
      return [country, approximate, doubtful, corrected ?? false]
    }
    const matching = async (filter: object) => {
      const { people } = await ask('query_people', { scope: 'all', ...filter })
      return idsOf(people)
    }

    const seen = {
      plain: await marks('plain'),
      early: await marks('early'),
      moved: await marks('moved'),
      doubted: await marks('doubted'),
    }
    const doubtful = await matching({ doubtful_birthplace: true })
    const corrected = await matching({ corrected_birthplace: true })
    const believed = await matching({ doubtful_birthplace: false, corrected_birthplace: false })
    const georgian = await matching({ birth_country: 'GE' })
    await close()

    assert.deepEqual(seen, {
      plain: ['BR', false, false, false],
      early: [null, false, true, false],
      moved: ['GE', false, false, true],
      doubted: [null, false, true, false],
    })
    assert.sameMembers(doubtful, ['early', 'doubted'])
    assert.deepEqual(corrected, ['moved'])
    assert.sameMembers(believed, ['root', 'plain'])
    assert.deepEqual(georgian, ['moved'])
  })

  test('test_the_journey_counts_countries_by_generation', async ({ assert }) => {
    const { generations } = await tree.ask('get_journey')

    assert.deepEqual(
      generations.map((step: any) => [step.generation, step.known, step.with_country]),
      [
        [1, 2, 0],
        [2, 2, 2],
        [3, 2, 0],
        [4, 1, 0],
      ]
    )
    assert.containsSubset(generations[1], {
      countries: [
        { country: 'ES', persons: 1 },
        { country: 'MX', persons: 1 },
      ],
      ...{ possible: 4, typical_year_of_birth: { year: 1900, estimated: false } },
    })
    assert.isTrue(generations[3].mostly_legendary)

    const through = await tree.ask('get_journey', {
      ...{ through: 'fathersMother', generation_from: 2, generation_to: 2 },
    })
    assert.deepEqual(through.generations[0].countries, [{ country: 'MX', persons: 1 }])
    const missing = await tree.call('get_journey', { through: 'mothersMother' })
    assert.isTrue(missing.isError)
  })

  test('test_an_id_the_tree_does_not_have_is_a_plain_sentence: {0}')
    .with([
      ['get_person', { person: 'nobody' }],
      ['get_line', { ancestor: 'nobody' }],
      ['get_relationship', { person: 'zelpha', other: 'nobody' }],
      ['list_ancestors', { person: 'nobody' }],
      ['list_descendants', { person: 'nobody' }],
      ['get_tree_overview', { viewer: 'nobody' }],
      ['query_people', { viewer: 'nobody' }],
      ['get_journey', { viewer: 'nobody' }],
      ['list_facts', { viewer: '__proto__' }],
    ] as const)
    .run(async ({ assert }, [name, args]) => {
      const { isError, text } = await tree.call(name, args)

      assert.isTrue(isError)
      assert.match(text, /^There is no person with that id in this tree\./)
    })
})

test.group('Assistants: open questions', (group) => {
  let tree: Awaited<ReturnType<typeof asking>>
  group.each.setup(async () => {
    tree = await asking(FAMILY)
    return () => tree.close()
  })
  const people = (args: object): Promise<string[]> =>
    tree.ask('query_people', { ...args }).then((answer) => idsOf(answer.people))

  test('test_who_had_the_most_children', async ({ assert }) => {
    const { people: rows } = await tree.ask('query_people', {
      ...{ sort_by: 'children', direction: 'descending', limit: 2 },
    })

    assert.deepEqual(idsOf(rows), ['brum', 'dorn'])
    assert.containsSubset(rows[1], {
      ...{ children: 2, lifespan: 60, age_at_first_child: 40, age_at_last_child: 42 },
    })
  })

  test('test_in_which_century_they_lived_the_longest', async ({ assert }) => {
    const answer = await tree.ask('query_people', {
      ...{ group_by: 'century', measure: 'lifespan', sort_groups_by: 'median' },
    })

    assert.deepEqual(answer.groups, [
      { key: 19, persons: 3, statistics: { known: 3, min: 30, median: 90, max: 100 } },
      { key: 13, persons: 1, statistics: { known: 1, min: 90, median: 90, max: 90 } },
      { key: 20, persons: 3, statistics: { known: 3, min: 60, median: 60, max: 94 } },
    ])
    assert.equal(answer.ungrouped, 0)
    const large = await tree.ask('query_people', { group_by: 'century', min_group_size: 2 })
    assert.lengthOf(large.groups, 2)
  })

  test('test_which_given_name_was_handed_down_the_longest', async ({ assert }) => {
    const { groups } = await tree.ask('query_people', {
      ...{ group_by: 'given_name', sort_groups_by: 'handed_down' },
    })

    assert.equal(groups[0].persons, 2)
    assert.equal(groups[0].handed_down.generations, 2)
    assert.deepEqual(idsOf(groups[0].handed_down.persons), ['quimbo1', 'quimbo2'])
    assert.isNull(groups[1].handed_down)
  })

  test('test_filters_add_up', async ({ assert }) => {
    assert.sameMembers(await people({ surname: 'fizzlemoor' }), ['dorn', 'quimbo2'])
    assert.sameMembers(await people({ surname: 'fizz' }), [])
    assert.sameMembers(await people({ given_name: 'quimbo' }), ['dorn', 'quimbo2', 'quimbo1'])
    assert.sameMembers(await people({ given_name: 'quimbo', lifespan_min: 60 }), [
      ...['dorn', 'quimbo2'],
    ])
    assert.sameMembers(await people({ birth_country: 'MX' }), ['ilsa'])
    assert.sameMembers(await people({ reliability: 'legendary' }), ['brum'])
    assert.sameMembers(await people({ reliability: 'documented' }), ['dorn'])
    assert.sameMembers(
      await people({ age_at_child_min: 41, age_at_child_max: 60 }),
      ['dorn'].concat('quimbo2', 'ilsa')
    )
    assert.sameMembers(await people({ died_from: 2000, died_to: 2010 }), ['dorn', 'quimbo2'])
    assert.sameMembers(await people({ generation_from: 4 }), ['brum'])
    assert.sameMembers(await people({ has_portrait: true }), [])
    assert.lengthOf(await people({ scope: 'all' }), 10)
    assert.sameMembers(await people({ scope: 'descendants', viewer: 'tam' }), [
      ...['ilsa', 'dorn', 'zelpha', 'sib'],
    ])
  })

  test('test_what_makes_no_sense_says_why: {$self}')
    .with([
      { scope: 'all', group_by: 'generation' },
      { scope: 'all', generation_to: 4 },
      { scope: 'all', sort_by: 'generation' },
      { measure: 'lifespan' },
      { min_group_size: 2 },
      { group_by: 'century', sort_by: 'born' },
      { group_by: 'century', sort_groups_by: 'median' },
      { group_by: 'century', sort_groups_by: 'handed_down' },
      { born_from: 1900, born_to: 1800 },
      { born_from: 0 },
      { limit: 101 },
      { fizz: true },
      { birth_country: 'Fizzland' },
      { cursor: '25.000000000000' },
    ])
    .run(async ({ assert }, args) => {
      const { isError, text } = await tree.call('query_people', args)

      assert.isTrue(isError)
      assert.isAbove(text.length, 20)
      assert.notMatch(text, /\n\s+at /)
    })
})

test.group('Assistants: long answers', () => {
  test('test_pages_follow_each_other_without_a_gap: {0}')
    .with([
      ['list_ancestors', { limit: 100 }],
      ['query_people', { scope: 'all', limit: 100, sort_by: 'lifespan' }],
      ['list_line_ends', { limit: 7 }],
      ['search_people', { name: 'an', limit: 9 }],
    ] as const)
    .run(async ({ assert }, [name, args]) => {
      const tree = await asking(syntheticTree())
      const seen: string[] = []
      let cursor: string | null = null
      let total = 0
      do {
        const answer: any = await tree.ask(name, { ...args, ...(cursor && { cursor }) })
        seen.push(...idsOf(answer.people))
        ;({ next_cursor: cursor, total } = answer)
      } while (cursor !== null)
      await tree.close()

      assert.isAbove(total, args.limit)
      assert.lengthOf(seen, total)
      assert.equal(new Set(seen).size, total)
    })

  test('test_a_cursor_only_goes_on_with_its_own_question', async ({ assert }) => {
    const tree = await asking(syntheticTree())
    const { next_cursor: cursor } = await tree.ask('query_people', { gender: 'male', limit: 5 })

    const other = await tree.call('query_people', { gender: 'female', limit: 5, cursor })
    await tree.close()

    assert.isTrue(other.isError)
    assert.include(other.text, 'another question')
  })

  test('test_an_answer_that_is_too_large_is_refused_in_one_sentence', async ({ assert }) => {
    const data = syntheticTree()
    for (const person of data.persons) person.displayName = 'x'.repeat(MAX_ANSWER_BYTES / 50)
    const tree = await asking(data)

    const { isError, text } = await tree.call('query_people', { scope: 'all', limit: 100 })
    await tree.close()

    assert.isTrue(isError)
    assert.include(text, 'too large')
  })
})

test.group('Assistants: a couple listed the other way round', () => {
  test('test_assistants_read_the_places_by_the_gender_like_the_pages', async ({ assert }) => {
    const { ask, close } = await asking(
      smallTree({
        zelpha: { mother: 'mirl' },
        mirl: { father: 'ilsa', mother: 'tam' },
        ilsa: { gender: 'female', father: 'brum' },
        tam: { gender: 'male' },
      })
    )

    const lines = await ask('get_longest_lines', {})
    const sheet = await ask('get_person', { person: 'mirl' })
    await close()

    assert.deepEqual(
      lines.lines.map(
        (one: { grandparent: string; line: { last_person: { id: string } } | null }) => [
          one.grandparent,
          one.line?.last_person.id ?? null,
        ]
      ),
      [
        ['fathersFather', null],
        ['fathersMother', null],
        ['mothersFather', 'tam'],
        ['mothersMother', 'brum'],
      ]
    )
    assert.deepEqual(idsOf(sheet.parents), ['tam', 'ilsa'])
  })
})
