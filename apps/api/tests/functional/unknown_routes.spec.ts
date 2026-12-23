import { test } from '@japa/runner'
import { Writable } from 'node:stream'
import { Logger } from '@adonisjs/core/logger'
import { errors } from '@adonisjs/core/http'
import testUtils from '@adonisjs/core/services/test_utils'
import HttpExceptionHandler from '#exceptions/handler'
import { rawGet } from '#tests/support/raw_http'

const TREE = '/api/v1/trees/fizzlemoor'
const NOT_FOUND = { code: 'E_ROUTE_NOT_FOUND', message: 'There is no such route' }

test.group('Unknown routes', () => {
  test('test_an_unknown_route_never_quotes_its_address: {method} {path}')
    .with([
      { method: 'GET', path: `${TREE}/portraits/zelpha/extra` },
      { method: 'POST', path: `${TREE}/portraits/zelpha` },
      { method: 'DELETE', path: TREE },
      { method: 'GET', path: `${TREE}/zelpha?q=zelpha` },
      { method: 'PUT', path: '/api/zelpha' },
      { method: 'GET', path: '/api/zelpha' },
      { method: 'POST', path: '/t/fizzlemoor/persona/zelpha' },
    ])
    .run(async ({ assert }, { method, path }) => {
      const { status, headers, body } = await rawGet(path, {}, method)

      assert.equal(status, 404)
      assert.deepEqual(JSON.parse(body.toString()), NOT_FOUND)
      assert.notMatch(JSON.stringify(headers), /zelpha|fizzlemoor/)
    })

  test('test_nothing_is_logged_about_an_unknown_route', async ({ assert }) => {
    const lines: string[] = []
    const destination = new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk))
        done()
      },
    })
    const ctx = await testUtils.createHttpContext()
    ctx.logger = new Logger({ enabled: true, level: 'trace', destination })
    const handler = new HttpExceptionHandler()

    await handler.report(new errors.E_ROUTE_NOT_FOUND(['GET', `${TREE}/zelpha`]), ctx)
    // The same, as another copy of the framework would throw it.
    const foreign = Object.assign(new Error(`Cannot GET:${TREE}`), {
      code: 'E_ROUTE_NOT_FOUND',
      status: 404,
    })
    await handler.report(foreign, ctx)
    assert.deepEqual(lines, [])

    await handler.report(new Error('something else'), ctx)
    assert.lengthOf(lines, 1)
  })
})
