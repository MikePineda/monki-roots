import assert from 'node:assert/strict'
import { test } from 'node:test'
import { importedModules } from './imported_modules.ts'

test('test_an_import_is_seen_however_it_is_written', () => {
  for (const code of [
    "import { readFileSync } from 'node:fs'",
    'import { readFileSync } from "node:fs"',
    "import 'node:fs'",
    "export * from 'node:fs'",
    "await import('node:fs')",
    'await import( `node:fs` )',
    "await import(\n  'node:fs'\n)",
    "require('node:fs')",
    "await import(/* x */ 'node:fs')",
    "await import(/* x */ /* 'y'\n */ 'node:fs')",
    "await import(// x\n 'node:fs')",
    "await import /* x */ ('node:fs')",
    "import { a } from /* x */ 'node:fs'",
    "import /* x */ 'node:fs'",
  ]) {
    assert.deepEqual(importedModules(code), ['node:fs'], code)
  }
})

test('test_every_import_of_a_file_is_given_in_order', () => {
  const code = "import { a } from './a.ts'\nconst glob = '/*'\nconst b = import('zod')\n"
  assert.deepEqual(importedModules(code), ['./a.ts', 'zod'])
})

test('test_a_sentence_is_no_import', () => {
  assert.deepEqual(importedModules('/** The way from `start` to `end`. */'), [])
})
