import { test } from '@japa/runner'
import { judgeMessage } from '#mcp/http/served_methods'

const message = (fields: object) => JSON.stringify({ jsonrpc: '2.0', ...fields })

test.group('The methods of /mcp', () => {
  test('test_these_are_served_and_nothing_else: {$self}')
    .with(['initialize', 'ping', 'server/discover', 'tools/call', 'tools/list'])
    .run(({ assert }, method) => {
      assert.deepEqual(judgeMessage(message({ id: 0, method })), { kind: 'serve' })
      assert.equal(judgeMessage(`\uFEFF${message({ id: 0, method })}`).kind, 'serve')
      assert.equal(judgeMessage(message({ id: 0, method: `${method}/x` })).kind, 'refuse')
    })

  test('test_what_is_no_question_is_refused: {0}')
    .with([
      ['', 400, -32700, null],
      ['{', 400, -32700, null],
      ['[]', 400, -32600, null],
      ['null', 400, -32600, null],
      ['{"id":7}', 400, -32600, 7],
      ['{"id":7,"method":["tools/list"]}', 400, -32600, 7],
      ['{"id":7,"method":"constructor"}', 200, -32601, 7],
      ['{"id":{"a":1},"method":"fizz"}', 200, -32601, null],
    ] as const)
    .run(({ assert }, [raw, status, code, id]) => {
      const verdict = judgeMessage(raw)

      assert.containsSubset(verdict, { kind: 'refuse', status, id, error: { code } })
    })
})
