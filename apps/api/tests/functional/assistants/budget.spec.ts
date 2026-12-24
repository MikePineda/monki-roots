import { test } from '@japa/runner'
import { syntheticTree } from '@monkiroots/shared/testing'
import { MAX_ANSWER_BYTES } from '#mcp/tool'
import { askTree, openTreeOf } from '#tests/support/assistants'
import { cheapestCpuMs } from '#tests/support/cheapest_cpu_ms'

const BUDGET_MS = 1000

test.group('Assistants: a large tree', () => {
  test('test_every_tool_answers_within_a_second_on_a_tree_of_35_000_persons', async ({
    assert,
  }) => {
    const data = syntheticTree({
      ...{ personCount: 35_000, depth: 120, spineLength: 400, collapseRate: 0.3 },
    })
    const open = openTreeOf(data)
    const tree = await askTree(async () => open)
    const { people: oldest } = await tree.ask('query_people', { sort_by: 'generation', limit: 3 })
    const { people: deepest } = await tree.ask('query_people', {
      ...{ sort_by: 'generation', direction: 'descending', limit: 1 },
    })
    const [near, far] = [oldest[2].id, deepest[0].id]

    const calls: [string, Record<string, unknown>][] = [
      ['get_tree_overview', {}],
      ['search_people', { name: 'an', limit: 100 }],
      ['get_person', { person: far }],
      ['get_relationship', { person: near, other: far }],
      ['list_ancestors', { limit: 100 }],
      ['list_descendants', { person: far, limit: 100 }],
      ['get_line', { ancestor: far, lines: 5 }],
      ['get_longest_lines', { grandparent: 'fathersFather' }],
      ['list_line_ends', { limit: 100 }],
      ['query_people', { scope: 'all', sort_by: 'children', direction: 'descending', limit: 100 }],
      ['query_people', { group_by: 'century', measure: 'lifespan' }],
      ['query_people', { group_by: 'given_name', sort_groups_by: 'handed_down', limit: 100 }],
      ['get_journey', {}],
      ['list_facts', {}],
      ['get_coincidences', { limit: 50 }],
    ]
    const report = []
    for (const [name, args] of calls) {
      let bytes = 0
      const ms = await cheapestCpuMs(3, async () => {
        const { isError, text } = await tree.call(name, args)
        assert.isFalse(isError, `${name}: ${text}`)
        bytes = Buffer.byteLength(text)
      })
      report.push(`${name} ${Math.round(ms)} ms ${bytes} bytes`)
      assert.isBelow(ms, BUDGET_MS, name)
      assert.isAtMost(bytes, MAX_ANSWER_BYTES, name)
    }
    // Another point of view is worked out in the same second.
    const viewers = data.persons.slice(10, 13).map(({ id }) => id)
    const ms = await cheapestCpuMs(3, () => tree.call('list_facts', { viewer: viewers.pop() }))
    report.push(`another viewer ${Math.round(ms)} ms`)
    assert.isBelow(ms, BUDGET_MS, 'another viewer')
    await tree.close()
    if (process.env.REPORT_BUDGET) console.log(report.join('\n'))
  })
})
