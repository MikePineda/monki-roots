import { test } from '@japa/runner'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { rawSocket } from '#tests/support/raw_http'

/** Written out here, so nobody loosens it without changing a test. */
const POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ')

const EXPECTED = {
  'content-security-policy': POLICY,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
}

const STATIC_FILE = 'protective-headers-probe.js'

test.group('Protective headers', (group) => {
  group.setup(async () => {
    await mkdir(app.publicPath(), { recursive: true })
    await writeFile(app.publicPath(STATIC_FILE), '// probe')
    return () => rm(app.publicPath(STATIC_FILE))
  })

  const get = (path: string, more = '') =>
    `GET ${path} HTTP/1.1\r\nHost: roots.example.com\r\n${more}Connection: close\r\n\r\n`

  test('test_every_answer_carries_the_protective_headers: {kind}')
    .with([
      { kind: 'the shell', status: 0, message: get('/') },
      { kind: 'a deep link', status: 0, message: get('/t/somebody/hilo') },
      { kind: 'a static file', status: 200, message: get(`/${STATIC_FILE}`) },
      {
        kind: 'part of a static file',
        status: 206,
        message: get(`/${STATIC_FILE}`, 'Range: bytes=0-1\r\n'),
      },
      { kind: 'robots', status: 200, message: get('/robots.txt') },
      { kind: 'health', status: 200, message: get('/api/health') },
      { kind: 'an unknown tree', status: 404, message: get('/api/v1/trees/nobody/snapshot') },
      { kind: 'a portrait', status: 404, message: get('/api/v1/trees/nobody/portraits/S1') },
      {
        kind: 'a portrait whose address does not decode',
        status: 404,
        message: get('/api/v1/trees/nobody/portraits/%FF'),
      },
      { kind: 'an unknown API route', status: 404, message: get('/api/nothing') },
      {
        kind: 'a method nobody answers',
        status: 404,
        message: get('/api/health').replace('GET', 'DELETE'),
      },
      { kind: 'a malformed address', status: 400, message: get('/%FF') },
      { kind: 'bytes that are no request', status: 400, message: 'HELLO\r\n\r\n' },
    ])
    .run(async ({ assert }, { status, message }) => {
      const answer = await rawSocket(message)
      const [head] = answer.split('\r\n\r\n')
      const [first, ...lines] = head.split('\r\n')
      // Without a web build in public/ the shell is a 404, which needs the headers as much.
      if (status !== 0) assert.match(first, new RegExp(`^HTTP/1.1 ${status} `))

      for (const [name, value] of Object.entries(EXPECTED)) {
        const sent = lines.filter((line) => line.toLowerCase().startsWith(`${name}:`))
        assert.deepEqual(
          sent.map((line) => line.slice(name.length + 1).trim()),
          [value]
        )
      }
    })
})
