import { cpuMsInTurns, smallTree, syntheticTree } from '@monkiroots/shared/testing'
import { fictionalFamily, fictionalSnapshot } from '../../../testing/fictional-family'
import type { TreeAnswer, TreeQuery, TreeQueryInput, TreeQueryKind } from './tree_queries'
import { TreeQueryEngine } from './tree_query_engine'

const engine = new TreeQueryEngine(fictionalSnapshot())

const ask = <K extends TreeQueryKind>(kind: K, input: TreeQueryInput<K>, viewerId = 'root') =>
  engine.answer<K>({ ...input, kind, viewerId } as unknown as TreeQuery<K>)

const search = (text: string, viewerId = 'root') =>
  ask('search', { text, limit: 20 }, viewerId).map(({ id }) => id)

describe('TreeQueryEngine', () => {
  it('test_the_summary_joins_the_stats_with_the_facts_of_the_tree', () => {
    const summary = ask('summary', {})

    expect(summary).toMatchObject({
      treeName: 'Small tree',
      personCount: 12,
      rootPersonId: 'root',
      generatedAt: '2026-01-01T00:00:00Z',
      snapshotVersion: 1,
      viewer: { id: 'root', name: 'Zelpha Glimworth' },
      earliest: { id: 'myth', name: 'Zorvan Tarnablix' },
    })
    expect(summary.stats.distinctAncestors).toBe(8)
    expect(summary.stats.deepestGeneration).toBe(5)
    expect(ask('summary', {}, 'dad').stats.deepestGeneration).toBe(4)
  })

  it('test_longest_lines_mark_where_the_legend_begins', () => {
    const { overall, byGrandparent } = ask('longestLines', { ranking: 'total', limit: 1 })
    const [line] = overall

    expect(line.persons.map(({ id }) => id)).toEqual([
      'root',
      'dad',
      'grandpa',
      'founder',
      'undated',
      'myth',
    ])
    expect(line).toMatchObject({ generations: 5, lastYear: 1100, legendStartsAt: 5 })
    expect(line.persons[1]).toMatchObject({
      birthPlace: { name: 'Port Glimmer', doubtful: false },
      reliability: 'documented',
    })
    expect(byGrandparent.mothersFather[0].persons[2].id).toBe('mumsDad')
    expect(byGrandparent.mothersMother).toEqual([])

    const [documented] = ask('longestLines', { ranking: 'documented', limit: 1 }).overall
    expect(documented).toMatchObject({ generations: 4, legendStartsAt: null })
  })

  it('test_a_person_of_a_line_comes_with_their_dates_and_place_in_that_line', () => {
    const tree = fictionalFamily()
    tree.persons.find(({ id }) => id === 'myth')!.birth!.formal = 'A+1100'
    const { byGrandparent, legendCutoffYear } = new TreeQueryEngine(
      fictionalSnapshot(tree)
    ).answer<'longestLines'>({
      ...{ kind: 'longestLines', viewerId: 'root', legendCutoffYear: 1400 },
      ...{ ranking: 'total', limit: 1 },
    })
    const persons = byGrandparent.fathersFather[0].persons

    expect(legendCutoffYear).toBe(1400)
    expect(persons.map(({ kinship }) => kinship.es)).toEqual([
      'tú',
      'padre',
      'abuelo',
      'bisabuelo',
      'tatarabuelo',
      'chozno',
    ])
    expect(persons[4].kinship.en).toBe('2nd great-grandfather')
    expect(persons[2]).toMatchObject({
      birth: { year: 1920, isEstimate: false },
      death: { year: 1990, isEstimate: false },
      birthPlace: { name: 'Port Glimmer', doubtful: false },
      birthCountry: 'XA',
    })
    expect(persons[4]).toMatchObject({ birth: null, death: null, birthCountry: null })
    expect(persons[5].birth).toEqual({ year: 1100, isEstimate: true })
  })

  it('test_the_kinship_in_a_line_counts_the_steps_of_that_line', () => {
    const tree = fictionalFamily()
    // Also the father of `grandma`, one generation nearer than through `undated`.
    tree.parentLinks.push({
      childId: 'grandma',
      parentId: 'myth',
      role: 'father',
      lineage: 'biological',
      preferred: true,
    })
    const [line] = new TreeQueryEngine(fictionalSnapshot(tree)).answer<'longestLines'>({
      ...{ kind: 'longestLines', viewerId: 'root', ranking: 'total', limit: 1 },
    }).overall

    expect(line.persons[5]).toMatchObject({ id: 'myth', kinship: { es: 'chozno' } })
  })

  it('test_estimated_years_are_flagged_in_view_models', () => {
    const [{ persons }] = ask('longestLines', { ranking: 'total', limit: 1 }).overall
    const estimate = { year: 1860, isEstimate: true }

    expect(persons[3].year).toEqual({ year: 1890, isEstimate: false })
    expect(persons[4].year).toEqual(estimate)
    expect(persons[0].year).toBeNull()
    expect(ask('person', { personId: 'undated' }).year).toEqual(estimate)
    expect(ask('search', { text: 'feldrin', limit: 1 })[0].year).toEqual(estimate)
  })

  it('test_the_earliest_year_of_the_summary_says_whether_it_is_approximate', () => {
    const tree = fictionalFamily()
    const born = tree.persons.find(({ id }) => id === 'myth')!.birth!
    expect(ask('summary', {}).earliestYear).toEqual({ year: 1100, isEstimate: false })

    born.formal = 'A+1100'
    const { earliestYear } = new TreeQueryEngine(fictionalSnapshot(tree)).answer<'summary'>({
      kind: 'summary',
      viewerId: 'root',
    })

    expect(earliestYear).toEqual({ year: 1100, isEstimate: true })
  })

  it('test_reliability_follows_the_cutoff_of_the_tree', () => {
    const tree = new TreeQueryEngine(fictionalSnapshot())
    const legendary = (legendCutoffYear?: number) =>
      tree.answer<'summary'>({ kind: 'summary', viewerId: 'root', legendCutoffYear }).stats
        .byReliability.legendary
    const documented = (legendCutoffYear: number) =>
      tree.answer<'longestLines'>({
        ...{ kind: 'longestLines', viewerId: 'root', legendCutoffYear },
        ...{ ranking: 'documented', limit: 1 },
      }).overall[0]

    expect([legendary(), legendary(1000), legendary(1900), legendary()]).toEqual([1, 0, 3, 1])
    expect(documented(1000)).toMatchObject({ generations: 5, legendStartsAt: null })
    expect(documented(1900).generations).toBe(2)
  })

  it('test_facts_look_from_the_viewer', () => {
    const kinds = (viewerId: string) => ask('facts', {}, viewerId).map(({ kind }) => kind)

    expect(kinds('root')).toContain('ancestors_reached_by_several_paths')
    expect(kinds('dad')).not.toContain('ancestors_reached_by_several_paths')
    expect(kinds('myth')).toEqual([])
  })

  it('test_grandparents_come_with_how_far_the_tree_goes_through_them', () => {
    expect(ask('grandparentReach', {})).toEqual([
      { branch: 'fathersFather', givenName: 'Íñigo', gender: 'male', generations: 5 },
      { branch: 'fathersMother', givenName: 'Brisella', gender: 'female', generations: 2 },
      { branch: 'mothersFather', givenName: 'Yortu', gender: 'male', generations: 5 },
    ])
  })

  it('test_the_person_sheet_describes_the_family', () => {
    const sheet = ask('person', { personId: 'dad' })

    expect(sheet).toMatchObject({
      name: 'Krellan Glimworth',
      givenName: 'Krellan',
      surname: 'Glimworth',
      gender: 'male',
      sourceCount: 2,
      reliability: 'documented',
      birth: { year: 1950, place: { name: 'Port Glimmer', countryCode: 'XA' } },
      death: null,
      kinship: {
        value: { kind: 'ancestor', generations: 1, side: 'paternal' },
        label: { es: 'padre', en: 'father' },
      },
      pathCount: 1n,
    })
    expect(sheet.parents.map(({ id }) => id)).toEqual(['grandpa', 'grandma'])
    expect(sheet.children.map(({ id }) => id)).toEqual(['halfSister', 'brother', 'root'])
    expect(sheet.partners).toHaveLength(1)
    expect(sheet.partners[0]).toMatchObject({ id: 'mum', marriage: { year: 1978 } })
  })

  it('test_the_person_sheet_tells_half_siblings_and_alternate_parents', () => {
    const { siblings, parents, examplePaths } = ask('person', { personId: 'root' })

    expect(siblings.map(({ id, half }) => [id, half])).toEqual([
      ['halfSister', true],
      ['brother', false],
    ])
    expect(parents.map(({ id, preferred, lineage }) => [id, preferred, lineage])).toEqual([
      ['dad', true, 'biological'],
      ['mum', true, 'biological'],
      ['grandma', false, 'adoptive'],
    ])
    expect(examplePaths).toHaveLength(1)
    const { children } = ask('person', { personId: 'grandma' })
    expect(children.map(({ id, preferred }) => [id, preferred])).toEqual([
      ['dad', true],
      ['root', false],
    ])
  })

  it('test_the_person_sheet_names_every_path_when_an_ancestor_repeats', () => {
    const { pathCount, examplePaths } = ask('person', { personId: 'founder' })

    expect(pathCount).toBe(2n)
    expect(examplePaths.map((path) => path.map(({ id }) => id))).toEqual([
      ['root', 'dad', 'grandpa', 'founder'],
      ['root', 'mum', 'mumsDad', 'founder'],
    ])
  })

  it('test_a_person_who_is_no_ancestor_has_no_paths', () => {
    const { pathCount, examplePaths, kinship } = ask('person', { personId: 'brother' })

    expect(pathCount).toBe(0n)
    expect(examplePaths).toEqual([])
    expect(kinship.label).toEqual({ es: 'hermano', en: 'brother' })
  })

  it('test_search_ignores_accents_and_case', () => {
    expect(search('INIGO')).toEqual(['grandpa'])
    expect(search('íñigo glim')).toEqual(['grandpa'])
    expect(search('nandrel')).toEqual(['mum', 'mumsDad'])
    expect(search('  ')).toEqual([])
  })

  it('test_search_ranks_by_closeness_to_the_viewer', () => {
    expect(search('vexlantis')).toEqual(['founder', 'undated'])
    expect(search('vexlantis', 'myth')).toEqual(['undated', 'founder'])
  })

  it('test_a_found_person_says_what_they_are_to_the_viewer', () => {
    const [found] = ask('search', { text: 'inigo', limit: 1 })

    expect(found).toMatchObject({
      id: 'grandpa',
      birth: { year: 1920, isEstimate: false },
      death: { year: 1990, isEstimate: false },
      kinship: { value: { kind: 'ancestor', generations: 2 }, label: { es: 'abuelo' }, tie: null },
    })
    expect(ask('search', { text: 'inigo', limit: 1 }, 'dad')[0].kinship.label.es).toBe('padre')
  })

  it('test_the_nearest_family_starts_with_the_viewer', () => {
    const ids = (viewerId: string) => ask('nearest', { limit: 4 }, viewerId).map(({ id }) => id)

    expect(ids('root')).toEqual(['root', 'dad', 'mum', 'brother'])
    expect(ids('myth')).toEqual(['myth', 'undated', 'founder', 'grandpa'])
  })

  it('test_asked_persons_keep_their_order_and_lose_the_unknown_ones', () => {
    const persons = ask('persons', { personIds: ['myth', 'nobody', 'dad'] })

    expect(persons.map(({ id, kinship }) => [id, kinship.label.es])).toEqual([
      ['myth', 'chozno'],
      ['dad', 'padre'],
    ])
  })

  it('test_surnames_come_by_count_or_by_likeness', () => {
    expect(ask('surnames', { like: null, limit: 2 })).toEqual([
      { surname: 'Glimworth', count: 5 },
      { surname: 'Ñandrél', count: 2 },
    ])
    expect(ask('surnames', { like: 'glinworth', limit: 2 })[0].surname).toBe('Glimworth')
  })

  it('test_the_tree_knows_who_looks_and_whose_it_is', () => {
    expect(ask('viewer', {}, 'dad')).toMatchObject({
      viewer: { id: 'dad', name: 'Krellan Glimworth' },
      root: { id: 'root', name: 'Zelpha Glimworth' },
      ...{ viewerGivenName: 'Krellan', rootGivenName: 'Zelpha' },
    })
  })

  it('test_co_parents_come_from_the_children_with_or_without_a_couple_record', () => {
    const ids = (personId: string) => ask('person', { personId }).coParents.map(({ id }) => id)

    expect(ids('dad')).toEqual(['mum', 'other'])
    expect(ids('other')).toEqual(['dad'])
    expect(ids('founder')).toEqual([])
    const { kinship } = ask('person', { personId: 'other' })
    expect(kinship.value).toEqual({ kind: 'unrelated' })
    expect(kinship.tie).toEqual({ hadChildren: true, partner: { es: 'padre', en: 'father' } })
  })

  it('test_a_couple_without_children_is_not_called_co_parents', () => {
    const tree = fictionalFamily()
    tree.couples.push({ person1Id: 'myth', person2Id: 'brother', marriage: null })
    tree.couples.push({ person1Id: 'halfSister', person2Id: 'root', marriage: null })
    tree.persons.push({ ...tree.persons[0], id: 'partner', living: false })
    tree.couples.push({ person1Id: 'partner', person2Id: 'root', marriage: null })
    const { kinship, coParents } = new TreeQueryEngine(fictionalSnapshot(tree)).answer<'person'>({
      ...{ kind: 'person', viewerId: 'root', personId: 'partner' },
    })

    expect(coParents).toEqual([])
    expect(kinship.tie).toEqual({ hadChildren: false, partner: null })
  })

  it('test_each_example_path_names_its_grandparent_and_its_own_kinship', () => {
    const { examplePaths, pathGrandparents } = ask('person', { personId: 'founder' })

    expect(pathGrandparents).toEqual([
      { branch: 'fathersFather', givenName: 'Íñigo', gender: 'male' },
      { branch: 'mothersFather', givenName: 'Yortu', gender: 'male' },
    ])
    expect(examplePaths[1].map(({ kinship }) => kinship.es)).toEqual([
      ...['tú', 'madre', 'abuelo', 'bisabuelo'],
    ])
    expect(ask('person', { personId: 'mum' }).pathGrandparents).toEqual([null])
    expect(ask('person', { personId: 'grandma' }).pathGrandparents).toMatchObject([
      { branch: 'fathersMother' },
    ])
  })

  it('test_a_person_with_more_paths_than_anybody_can_count_answers_at_once', () => {
    // Every child has both parents of the generation before: 2^40 paths.
    const persons: Parameters<typeof smallTree>[0] = {}
    for (let at = 0; at < 40; at++) {
      const parents = { father: `m${at + 1}`, mother: `f${at + 1}` }
      persons[`m${at}`] = { ...parents, gender: 'male' }
      persons[`f${at}`] = { ...parents, gender: 'female' }
    }
    let person!: TreeAnswer<'person'>
    const { answer } = cpuMsInTurns(5, () => ({
      answer: () => {
        person = new TreeQueryEngine(fictionalSnapshot(smallTree(persons))).answer<'person'>({
          ...{ kind: 'person', viewerId: 'm0', personId: 'm40' },
        })
      },
    }))

    expect(person.pathCount).toBe(2n ** 39n)
    expect(person.examplePaths).toHaveLength(5)
    expect(answer[0], `rounds of ${answer.map(Math.round).join(', ')} ms`).toBeLessThanOrEqual(500)
  })

  it('test_the_fan_puts_each_ancestor_in_its_ahnentafel_position', () => {
    const fan = ask('ancestorFan', { generations: 3 })
    const idAt = (position: number) => {
      const row = fan.person[position - 1]
      return row === -1 ? null : fan.persons[row].id
    }

    expect(Array.from(fan.position)).toEqual(Array.from({ length: 15 }, (_, at) => at + 1))
    expect([1, 2, 3, 4, 5, 6, 7, 8, 12].map(idAt)).toEqual([
      'root',
      'dad',
      'mum',
      'grandpa',
      'grandma',
      'mumsDad',
      null,
      'founder',
      'founder',
    ])
    expect(fan.persons.filter(({ id }) => id === 'founder')).toHaveLength(1)
    // Father's father and mother's father.
    expect([fan.branches[7], fan.branches[11], fan.branches[0]]).toEqual([1 | 4, 1 | 4, 0])
    expect([fan.birthYear[1], fan.country[1], fan.country[2]]).toEqual([1950, 'XA', null])
  })

  it('test_the_fan_can_start_from_another_person_and_still_speaks_to_the_viewer', () => {
    const fan = ask('ancestorFan', { generations: 7, centreId: 'dad' })
    const person = (id: string) => fan.persons.find((one) => one.id === id)!

    expect(fan.persons[fan.person[0]].id).toBe('dad')
    expect(fan.persons[fan.person[1]].id).toBe('grandpa')
    // Nearest to the viewer, not to the centre.
    expect(person('grandpa').kinship.label.es).toBe('abuelo')
    expect(person('grandpa')).toMatchObject({
      givenName: 'Íñigo',
      ageAtDeath: { years: 70, isEstimate: false },
      birthCountry: { code: 'XA', approximate: false },
      // Founder, undated and myth.
      knownAncestors: 3,
    })
    expect(person('dad').ageAtDeath).toBeNull()
    expect(() => ask('ancestorFan', { generations: 7, centreId: 'nobody' })).toThrow(
      expect.objectContaining({ code: 'E_UNKNOWN_PERSON' })
    )
  })

  it('test_the_fan_is_capped_at_twelve_generations', () => {
    const fan = ask('ancestorFan', { generations: 40 })

    expect(fan.generations).toBe(12)
    expect(fan.person).toHaveLength(8191)
    expect(ask('ancestorFan', { generations: 0 }).person).toHaveLength(1)
  })

  it('test_completeness_and_collapse_look_from_the_viewer', () => {
    expect(ask('completeness', {}).generations[1]).toEqual({
      generation: 1,
      knownAncestors: 2,
      expectedAncestors: 2n,
    })
    expect(ask('pedigreeCollapse', {}).repeatedAncestors.map(({ personId }) => personId)).toEqual([
      'founder',
      'myth',
      'undated',
    ])
    expect(ask('pedigreeCollapse', {}, 'dad').repeatedAncestors).toEqual([])
  })

  it('test_the_feed_starts_with_the_facts_of_the_cover', () => {
    const facts = ask('facts', {})

    expect(ask('feedFacts', {}).slice(0, facts.length)).toEqual(facts)
    expect(ask('feedFacts', {}).length).toBeGreaterThan(facts.length)
    expect(ask('feedFacts', {}, 'dad')).not.toEqual(ask('feedFacts', {}))
  })

  it('test_where_the_lines_end_follows_the_viewer_and_the_legend_cutoff', () => {
    const row = (viewerId: string, legendCutoffYear?: number) =>
      engine.answer<'lineEndsPage'>({
        ...{ kind: 'lineEndsPage', viewerId, legendCutoffYear },
        ...{ list: 'ends', branch: null, page: 0 },
      }).rows[1]

    expect(ask('lineEnds', {}).ends).toBe(2)
    expect(ask('lineEnds', {}, 'mum').ends).toBe(1)
    expect(row('root')).toMatchObject({ id: 'myth', generation: 5, trust: 'legendary' })
    expect(row('dad')).toMatchObject({ id: 'myth', generation: 4 })
    expect(row('dad', 1000).trust).toBe('uncounted')
  })

  it('test_the_timeline_follows_the_viewer_the_present_year_and_the_legend_cutoff', () => {
    const alive = (viewerId: string, untilYear: number, legendCutoffYear?: number) =>
      engine.answer<'aliveInYear'>({
        ...{ kind: 'aliveInYear', viewerId, untilYear, legendCutoffYear, year: 2005, page: 0 },
      })
    const until = (untilYear: number) => ask('timeline', { untilYear }).range?.to

    expect([until(2026), until(2030), until(2026)]).toEqual([2026, 2030, 2026])
    expect(alive('root', 2026).rows.map(({ id }) => id)).toEqual(['dad', 'mum'])
    expect(alive('dad', 2026).total).toBe(0)
    expect(alive('root', 2004).total).toBe(0)
    expect(alive('root', 2026, 1960).rows.map(({ legendary }) => legendary)).toEqual([true, true])
    const line = ask('lifeLine', { untilYear: 2026, branch: 'mothersFather' })
    expect(line?.persons.map(({ id }) => id).slice(0, 3)).toEqual(['root', 'mum', 'mumsDad'])
  })

  it('test_the_star_chart_follows_the_viewer_and_the_legend_cutoff', () => {
    const { ancestors, legendary } = ask('sky', {})
    expect([ancestors, legendary]).toEqual([8, 1])
    expect(ask('sky', {}, 'dad').ancestors).toBe(5)
    expect(ask('skyStar', { star: 0 }, 'dad')?.person.id).toBe('dad')
    expect(engine.answer({ kind: 'sky', viewerId: 'root', legendCutoffYear: 1000 }).legendary).toBe(
      0
    )
  })

  it('test_the_journey_follows_the_viewer_and_the_legend_cutoff_and_is_worked_out_once', () => {
    const filter = { branch: null, follow: null }
    const known = (viewerId?: string) =>
      ask('journey', filter, viewerId).rows.map((row) => row.known)
    expect(known()).toEqual([2, 3, 1, 1, 1])
    expect(known('dad')).toEqual([2, 1, 1, 1])

    const table = ask('journey', filter)
    expect(ask('journeyStep', { ...filter, generation: 2 }).dots).toMatchObject([
      { countryCode: 'XA', count: 1 },
    ])
    ask('journeyPersons', { ...filter, generation: 2, countryCode: 'XA', page: 0 })
    expect(ask('journey', filter)).toBe(table)
    const later = { ...filter, kind: 'journey', viewerId: 'root', legendCutoffYear: 1000 } as const
    expect(engine.answer(later).news.flat()).toEqual([])
    expect(table.news.flat()).toEqual([{ kind: 'legend' }])
  })

  it('test_a_link_cut_for_closing_a_cycle_is_not_a_relative', () => {
    const tree = fictionalFamily()
    tree.parentLinks.push({
      childId: 'myth',
      parentId: 'root',
      role: 'mother',
      lineage: 'unknown',
      preferred: true,
    })
    const cyclic = new TreeQueryEngine(fictionalSnapshot(tree))
    const sheet = (personId: string) =>
      cyclic.answer<'person'>({ kind: 'person', viewerId: 'root', personId })

    expect(sheet('myth').parents).toEqual([])
    expect(sheet('root').children).toEqual([])
  })

  it('test_unknown_persons_and_snapshot_versions_are_refused', () => {
    const code = (work: () => unknown) => {
      try {
        work()
      } catch (error) {
        return (error as { code: string }).code
      }
      return null
    }
    const other = { ...fictionalSnapshot(), v: 99 } as unknown as ReturnType<
      typeof fictionalSnapshot
    >

    expect(code(() => ask('summary', {}, 'nobody'))).toBe('E_UNKNOWN_PERSON')
    expect(code(() => ask('person', { personId: 'nobody' }))).toBe('E_UNKNOWN_PERSON')
    expect(code(() => ask('search', { text: 'a', limit: 1 }, 'nobody'))).toBe('E_UNKNOWN_PERSON')
    expect(code(() => new TreeQueryEngine(other))).toBe('E_UNSUPPORTED_SNAPSHOT_VERSION')
    expect(
      code(() => new TreeQueryEngine({ ...fictionalSnapshot(), rootPersonId: 'nobody' }))
    ).toBe('E_UNKNOWN_PERSON')
  })

  it('test_search_answers_100000_persons_within_budget', () => {
    const tree = syntheticTree({
      personCount: 100_000,
      depth: 150,
      spineLength: 600,
      collapseRate: 0.3,
    })
    const snapshot = fictionalSnapshot(tree)
    let large!: TreeQueryEngine
    const { build } = cpuMsInTurns(1, () => ({
      build: () => (large = new TreeQueryEngine(snapshot)),
    }))
    const find = (text: string) =>
      large.answer<'search'>({ kind: 'search', viewerId: tree.rootPersonId, text, limit: 20 })
    const { warmUp } = cpuMsInTurns(1, () => ({ warmUp: () => find('z') }))
    // Time of the processor, and the searches take turns: one busy moment of the machine
    // cannot fall on every run of the same search.
    const texts = ['glim', 'zorvan t', 'rell', 'o', 'nobody here']
    const times = Object.values(
      cpuMsInTurns(5, () => Object.fromEntries(texts.map((text) => [text, () => find(text)])))
    ).map(([cheapest]) => cheapest)

    console.info(
      `100,000 persons: index ${build[0].toFixed(0)} ms, first search ${warmUp[0].toFixed(0)} ms, ` +
        `searches ${times.map((time) => time.toFixed(1)).join(', ')} ms`
    )
    expect(find('glim')).toHaveLength(20)
    expect(Math.max(...times)).toBeLessThan(30)
  })
})
