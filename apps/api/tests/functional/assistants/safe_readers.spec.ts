import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from '@japa/runner'
import { yearViolations } from '@monkiroots/shared/testing'

const root = join(import.meta.dirname, '../../../app')

// `placesById` and what the owner says of an event have their own guard, over the whole API.
const sources = ['mcp', 'domain/tree_questions'].flatMap((folder) =>
  readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((path) => path.endsWith('.ts'))
    .map((path) => ({
      path: `${folder}/${path}`,
      text: readFileSync(join(root, folder, path), 'utf8'),
    }))
)

test.group('Assistants: years and places', () => {
  test('test_no_tool_gives_a_place_without_its_marks', ({ assert }) => {
    const askers = sources.filter(({ text }) => /\beventPlace\(/.test(text))

    // Ask `writtenPlace` or `eventCountry`.
    assert.deepEqual(
      askers.map(({ path }) => path),
      []
    )
  })

  test('test_a_tool_reads_nothing_but_the_tree_it_was_given', ({ assert }) => {
    // Whoever opens the tree does the reading: `TreeOpener` and `ExploredTrees`.
    const judged = sources.filter(({ path }) =>
      /^(?:mcp\/tools|domain\/tree_questions)\//.test(path)
    )
    const allowed =
      /^(?:\.\/.*|zod|node:crypto|@monkiroots\/shared|#domain\/tree_questions\/.*|#mcp\/(?:schemas|tool))$/

    assert.isAbove(judged.length, 20)
    assert.deepEqual(
      judged.flatMap(({ path, text }) => [
        ...[...text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)]
          .filter(([, from]) => !allowed.test(from))
          .map(([, from]) => `${path}: ${from}`),
        ...(/\bnew Date\b|\bDate\.now|\bprocess\.|\bfetch\(|Math\.random/.test(text) ? [path] : []),
      ]),
      []
    )
  })

  test('test_no_tool_dates_a_person_by_itself', ({ assert }) => {
    assert.isAbove(sources.length, 30)
    assert.deepEqual(
      sources.flatMap((source) =>
        yearViolations(source, { yearFiles: [] }).map((found) => `${source.path}: ${found}`)
      ),
      []
    )
  })
})
