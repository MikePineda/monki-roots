import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from '@japa/runner'
import { yearViolations } from '@monkiroots/shared/testing'

const root = join(import.meta.dirname, '../../../app')

test.group('Assistants: years', () => {
  test('test_no_tool_dates_a_person_by_itself', ({ assert }) => {
    // The places have their own guard, over the whole of the API.
    const sources = ['mcp', 'domain/tree_questions'].flatMap((folder) =>
      readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
        .filter((path) => path.endsWith('.ts'))
        .map((path) => ({
          path: `${folder}/${path}`,
          text: readFileSync(join(root, folder, path), 'utf8'),
        }))
    )

    assert.isAbove(sources.length, 30)
    assert.deepEqual(
      sources.flatMap((source) =>
        yearViolations(source, { yearFiles: [] }).map((found) => `${source.path}: ${found}`)
      ),
      []
    )
  })
})
