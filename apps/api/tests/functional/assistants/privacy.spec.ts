import { test } from '@japa/runner'
import app from '@adonisjs/core/services/app'
import type { CompactSnapshot, LivingPolicy, Person } from '@monkiroots/shared'
import { decodeSnapshot, redactLiving } from '@monkiroots/shared'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { ExploredTrees } from '#mcp/explored_trees'
import type { McpLogger } from '#mcp/tool'
import TreeImport from '#models/tree_import'
import { decompressJson } from '#services/payload_compression'
import { PortraitLoader } from '#services/portrait_loader'
import { TreePolicyChanger } from '#services/tree_policy_changer'
import {
  askServedTree,
  askTree,
  connect,
  mcpPost,
  openTreeOf,
  toolCall,
} from '#tests/support/assistants'
import { PortraitFolder } from '#tests/support/portrait_folder'
import { portraitPack } from '#tests/support/tar_archive'
import { TreeFiles } from '#tests/support/tree_files'
import { losslessWebp } from '#tests/support/webp_image'

/** Two trees with different persons under different ids. */
const treeOf = (mark: string) => {
  const data = syntheticTree({ livingGenerations: 3, titledRate: 0.5, occupationRate: 0.5 })
  const id = (old: string) => `${mark}${old}`
  // The living have no namesakes, to find them by name.
  const nameOf = ({ displayName, living, id: old }: Person) =>
    `${mark} ${displayName}${living ? ` of ${old}` : ''}`
  return {
    ...data,
    rootPersonId: id(data.rootPersonId),
    persons: data.persons.map((person) => ({
      ...person,
      ...{ id: id(person.id), displayName: nameOf(person) },
    })),
    parentLinks: data.parentLinks.map((link) => ({
      ...link,
      ...{ childId: id(link.childId), parentId: id(link.parentId) },
    })),
    couples: data.couples.map((couple) => ({
      ...couple,
      ...{ person1Id: id(couple.person1Id), person2Id: id(couple.person2Id) },
    })),
  }
}

/** Every tool with arguments that make it say as much as it can about one person. */
const callsAbout = (person: string, other: string): [string, Record<string, unknown>][] => [
  ['get_tree_overview', { viewer: person }],
  ['search_people', { name: 'an', viewer: person, limit: 100 }],
  ['get_person', { person }],
  ['get_person', { person: other, viewer: person }],
  ['get_relationship', { person, other }],
  ['list_ancestors', { person, limit: 100 }],
  ['list_descendants', { person: other, limit: 100 }],
  ['get_line', { viewer: person, ancestor: other, lines: 5 }],
  ['get_longest_lines', { viewer: person, grandparent: 'fathersFather' }],
  ['list_line_ends', { viewer: person, limit: 100 }],
  ['query_people', { scope: 'all', viewer: person, sort_by: 'died', limit: 100 }],
  ['query_people', { scope: 'all', viewer: person, sort_by: 'name', limit: 100 }],
  ['query_people', { viewer: person, group_by: 'given_name', limit: 100 }],
  ['get_journey', { viewer: person }],
  ['list_facts', { viewer: person }],
  ['get_coincidences', { viewer: person, limit: 50 }],
]
const TOOLS = [...new Set(callsAbout('', '').map(([name]) => name))]

test.group('Assistants: privacy', (group) => {
  let files: TreeFiles
  group.each.setup(async () => {
    files = await TreeFiles.create()
    // Each test is undone, so the next snapshot gets the same id.
    const trees = new ExploredTrees()
    app.container.swap(ExploredTrees, () => trees)
    return () => {
      app.container.restore(ExploredTrees)
      return files.remove()
    }
  })

  test('test_the_calls_below_cover_every_tool', async ({ assert }) => {
    const { client, close } = await askTree(async () => openTreeOf(syntheticTree()))
    const { tools } = await client.listTools()
    await close()

    assert.sameMembers(
      tools.map(({ name }) => name),
      TOOLS
    )
  })

  test('test_under_{$self}_the_living_have_no_dates_no_places_and_no_more_than_the_app_shows')
    .with(['name_only', 'hidden'] as const satisfies LivingPolicy[])
    .run(async ({ assert }, livingPolicy) => {
      const data = treeOf('zz')
      const tree = await TreeFactory.merge({
        livingPolicy,
        rootPersonId: data.rootPersonId,
      }).create()
      await files.import(tree, data)
      const served = await askServedTree(tree)
      const parentId = data.parentLinks.find(
        ({ childId }) => childId === data.rootPersonId
      )!.parentId
      // What the import kept in full, redacted here.
      const { sourcePayload } = await TreeImport.findByOrFail('tree_id', tree.id)
      const inFull = decodeSnapshot((await decompressJson(sourcePayload)) as CompactSnapshot)
      assert.isNotNull(inFull.persons.find(({ id }) => id === data.rootPersonId)!.birth)
      const redacted = openTreeOf(redactLiving(inFull, livingPolicy), livingPolicy)
      redacted.slug = tree.slug
      const byHand = await askTree(async () => ({
        ...redacted,
        rows: new (redacted.rows.constructor as any)(redacted.explored, tree.slug),
        name: tree.name,
      }))
      const living = data.persons.filter((person) => person.living)
      assert.isAbove(living.length, 4)

      let livingRows = 0
      const judge = (value: any): void => {
        if (value === null || typeof value !== 'object') return
        if (value.living === true) {
          livingRows++
          for (const field of ['born', 'died', 'estimated_year', 'birthplace']) {
            assert.isNull(value[field], field)
          }
          if (livingPolicy === 'hidden') assert.isNull(value.name)
        }
        Object.values(value).forEach(judge)
      }
      for (const [name, args] of callsAbout(data.rootPersonId, parentId)) {
        const answer = await served.call(name, args)
        assert.isFalse(answer.isError, `${name}: ${answer.text}`)
        judge(answer.data)
        // The very bytes that the redacted tree gives, whose time of making is another.
        const madeAt = /"made_at":"[^"]*"/
        const expected = await byHand.call(name, args)
        assert.equal(answer.text.replace(madeAt, ''), expected.text.replace(madeAt, ''), name)
        if (livingPolicy === 'hidden') {
          for (const { displayName } of living) assert.notInclude(answer.text, `"${displayName}"`)
        }
      }
      const { data: sheet } = await served.call('get_person', { person: data.rootPersonId })
      await served.close()
      await byHand.close()

      assert.isAbove(livingRows, 20)
      assert.isNull(sheet.birth)
      assert.deepEqual([sheet.titles, sheet.occupations, sheet.other_names], [[], [], []])
    })

  test('test_the_portraits_of_the_living_are_told_as_the_app_shows_them: {0} {1}')
    .with([
      ['name_only', false, false],
      ['name_only', true, true],
      ['hidden', false, false],
      ['hidden', true, false],
      ['full', false, true],
    ] as const)
    .run(async ({ assert, cleanup }, [livingPolicy, livingPortraitsShown, isTold]) => {
      const folder = await PortraitFolder.create()
      cleanup(() => folder.remove())
      const data = treeOf('zz')
      const { rootPersonId } = data
      const dead = data.persons.find(({ living }) => !living)!.id
      const tree = await TreeFactory.merge({
        ...{ livingPolicy, livingPortraitsShown, rootPersonId },
      }).create()
      await files.import(tree, data)
      const pack = portraitPack({
        [rootPersonId]: losslessWebp({ width: 10, seed: 1 }),
        [dead]: losslessWebp({ width: 20, seed: 2 }),
      })
      const loader = await app.container.make(PortraitLoader)
      await loader.load(tree.slug, await files.write(pack, '.tar'))
      const served = await askServedTree(tree)

      const { people } = await served.ask('query_people', { scope: 'all', has_portrait: true })
      const without = await served.ask('query_people', { scope: 'all', has_portrait: false })
      const root = await served.ask('get_person', { person: rootPersonId })
      const other = await served.ask('get_person', { person: dead })
      await served.close()

      assert.sameMembers(
        people.map(({ id }: Person) => id),
        isTold ? [rootPersonId, dead] : [dead]
      )
      assert.equal(without.total, data.persons.length - people.length)
      assert.deepEqual([root.has_portrait, other.has_portrait], [isTold, true])
    })

  test('test_no_connection_reaches_another_tree: {$self}')
    .with(TOOLS)
    .run(async ({ assert, client }, name) => {
      const [own, other] = [treeOf('own'), treeOf('far')]
      const trees = []
      for (const data of [own, other]) {
        const tree = await TreeFactory.merge({
          ...{ assistantsAllowed: true, rootPersonId: data.rootPersonId },
        }).create()
        await files.import(tree, data)
        trees.push(tree)
      }
      const { accessToken } = await connect(client, trees[0])
      const parentOf = ({ parentLinks, rootPersonId }: typeof own) =>
        parentLinks.find(({ childId }) => childId === rootPersonId)!.parentId
      const answersAbout = async (data: typeof own) => {
        const results = []
        for (const [tool, args] of callsAbout(data.rootPersonId, parentOf(data))) {
          if (tool !== name) continue
          const response = await mcpPost(client, accessToken, toolCall(tool, args))
          results.push(response.body().result)
        }
        return results
      }

      for (const result of await answersAbout(own)) {
        assert.isNotTrue(result.isError)
        assert.notInclude(JSON.stringify(result), 'far')
      }
      for (const result of await answersAbout(other)) {
        assert.isTrue(result.isError)
        assert.notInclude(JSON.stringify(result), 'far')
      }
    })

  test('test_what_is_served_after_a_stricter_policy_is_what_the_next_call_reads', async ({
    assert,
  }) => {
    const data = treeOf('zz')
    const tree = await TreeFactory.merge({
      ...{ livingPolicy: 'full' as const, rootPersonId: data.rootPersonId },
    }).create()
    await files.import(tree, data)
    const served = await askServedTree(tree)
    const root = async () => {
      const { person } = await served.ask('get_person', { person: data.rootPersonId })
      return person
    }
    const before = await root()
    assert.isNotNull(before.born)

    const changer = await app.container.make(TreePolicyChanger)
    await changer.change(tree.slug, { livingPolicy: 'hidden' })
    await tree.refresh()

    const person = await root()
    await served.close()
    assert.isNull(person.born)
    assert.isNull(person.name)
  })

  test('test_the_log_says_which_tool_and_nothing_of_the_tree', async ({ assert }) => {
    const lines: string[] = []
    const write = (context: object, message: string) =>
      void lines.push(JSON.stringify([context, message]))
    const logger: McpLogger = { info: write, error: write }
    const data = treeOf('zz')
    const tree = await askTree(async () => openTreeOf(data), logger)
    await tree.call('search_people', { name: 'Zelpha' })
    await tree.call('get_person', { person: 'nobody' })
    await tree.close()
    const broken = await askTree(async () => {
      throw new Error('Zelpha broke it')
    }, logger)
    const { text } = await broken.call('get_tree_overview')
    await broken.close()

    assert.notInclude(text, 'Zelpha')
    assert.lengthOf(lines, 4)
    assert.include(lines[0], '"tool":"search_people","grantId":7,"outcome":"ok","durationMs":')
    assert.include(lines[1], '"outcome":"invalid_question"')
    for (const line of lines) assert.notMatch(line, /Zelpha|nobody|zz/)
  })
})
