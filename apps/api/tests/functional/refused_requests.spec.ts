import { test } from '@japa/runner'
import { rawSocket } from '#tests/support/raw_http'

const HOST = 'Host: roots.example.com\r\n'
const CLOSE = 'Connection: close\r\n'

/** Requests that never reach the middleware: Node or the router refuse them first. */
test.group('Refused requests', () => {
  function assertRefusal(assert: any, answer: string, status: number, code: string) {
    const [head, body] = answer.split('\r\n\r\n')
    assert.match(head, new RegExp(`^HTTP/1.1 ${status} `))
    assert.match(head, /^x-robots-tag: noindex, nofollow$/im)
    assert.match(head, /^content-type: application\/json/im)
    assert.equal(JSON.parse(body).code, code)
    assert.isString(JSON.parse(body).message)
  }

  test('test_a_malformed_url_still_says_noindex ({$self})')
    .with(['/%FF', '/api/v1/trees/a%FF', '/api/v1/trees/a%FF/snapshot'])
    .run(async ({ assert }, path) => {
      const answer = await rawSocket(`GET ${path} HTTP/1.1\r\n${HOST}${CLOSE}\r\n`)

      assertRefusal(assert, answer, 400, 'E_BAD_REQUEST')
    })

  test('test_an_oversized_header_still_says_noindex', async ({ assert }) => {
    const answer = await rawSocket(`GET / HTTP/1.1\r\n${HOST}X-Long: ${'a'.repeat(20_000)}\r\n\r\n`)

    assertRefusal(assert, answer, 431, 'E_HEADERS_TOO_LARGE')
  })

  test('test_a_request_that_is_not_http_still_says_noindex: {$self}')
    .with(['HELLO\r\n\r\n', `GET / HTTP/1.1\r\n${HOST}bad header\r\n\r\n`])
    .run(async ({ assert }, message) => {
      assertRefusal(assert, await rawSocket(message), 400, 'E_BAD_REQUEST')
    })

  test('test_a_request_without_a_host_still_says_noindex', async ({ assert }) => {
    const answer = await rawSocket(`GET / HTTP/1.1\r\n${CLOSE}\r\n`)

    assertRefusal(assert, answer, 400, 'E_BAD_REQUEST')
  })

  test('test_an_unknown_expectation_still_says_noindex', async ({ assert }) => {
    const answer = await rawSocket(`GET / HTTP/1.1\r\n${HOST}Expect: tea\r\n${CLOSE}\r\n`)

    assertRefusal(assert, answer, 417, 'E_EXPECTATION_FAILED')
  })
})
