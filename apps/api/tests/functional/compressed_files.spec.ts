import { test } from '@japa/runner'
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import app from '@adonisjs/core/services/app'
import { syntheticTree } from '@monkiroots/shared/testing'
import { TreeFactory } from '#database/factories/tree_factory'
import { PROTECTIVE_HEADERS } from '#domain/protective_headers'
import Snapshot from '#models/snapshot'
import { compressStaticFiles, COMPRESSED_FOLDER } from '#services/static_compressor'
import { rawGet, unlockCookieFor } from '#tests/support/raw_http'
import { TreeFiles } from '#tests/support/tree_files'

const NO_CACHE = 'no-cache'
const SHORT_LIVED = 'public, max-age=3600'
const IMMUTABLE = 'public, max-age=31536000, immutable'

/** Repetitive like code, and not only ASCII. */
const text = (label: string) => `/* ${label}: ñandú */\n`.repeat(200)

/** Under names that no build gives, so nothing real is overwritten. */
const SCRIPT = 'compressed-probe-HFSQMWGS.js'
const CATALOG = 'content/compressed-probe/es.json'
const FONT = 'compressed-probe.woff2'
const SMALL = 'compressed-probe-small.js'
const PROBES: Record<string, string> = {
  [SCRIPT]: text('script'),
  'compressed-probe.json': JSON.stringify([text('data')]),
  'i18n/compressed-probe.json': JSON.stringify([text('texts')]),
  [CATALOG]: JSON.stringify([text('history')]),
  [FONT]: text('font'),
  [SMALL]: '// small',
}
const SHELL = `<!doctype html><title>shell</title><app-root></app-root>${text('shell')}`

const ENCODINGS = [
  { accepted: 'br', encoding: 'br', decode: brotliDecompressSync },
  { accepted: 'gzip', encoding: 'gzip', decode: gunzipSync },
  { accepted: 'identity', encoding: undefined, decode: (body: Buffer) => body },
]

const get = (path: string, accepted?: string, more: Record<string, string> = {}, method = 'GET') =>
  rawGet(`/${path}`, { ...(accepted && { 'accept-encoding': accepted }), ...more }, method)

test.group('Compressed files', (group) => {
  group.setup(async () => {
    const files = { ...PROBES }
    if (!existsSync(app.publicPath('index.html'))) files['index.html'] = SHELL
    for (const [name, content] of Object.entries(files)) {
      await mkdir(join(app.publicPath(name), '..'), { recursive: true })
      await writeFile(app.publicPath(name), content)
    }
    await compressStaticFiles(app.publicPath(), app.makePath(COMPRESSED_FOLDER))
    return async () => {
      await Promise.all(Object.keys(files).map((name) => rm(app.publicPath(name))))
      await rm(app.publicPath('content/compressed-probe'), { recursive: true })
      await rm(app.makePath(COMPRESSED_FOLDER), { recursive: true })
    }
  })

  test('test_a_script_is_served_with_brotli_when_the_request_accepts_it', async ({ assert }) => {
    const { status, headers, body } = await get(SCRIPT, 'gzip, deflate, br, zstd')

    assert.equal(status, 200)
    assert.equal(headers['content-encoding'], 'br')
    assert.match(headers['content-type']!, /^text\/javascript/)
    assert.equal(headers['content-length'], String(body.length))
    assert.isBelow(body.length, Buffer.byteLength(PROBES[SCRIPT]))
  })

  test('test_a_file_is_served_as_it_is_when_the_request_accepts_no_encoding ({$self})')
    .with(['', 'identity', 'br;q=0, gzip;q=0', 'zstd'])
    .run(async ({ assert }, accepted) => {
      const { status, headers, body } = await get(SCRIPT, accepted)

      assert.equal(status, 200)
      assert.isUndefined(headers['content-encoding'])
      assert.equal(body.toString(), PROBES[SCRIPT])
    })

  test('test_gzip_is_used_when_brotli_is_not_accepted', async ({ assert }) => {
    const { headers } = await get(SCRIPT, 'gzip, deflate')

    assert.equal(headers['content-encoding'], 'gzip')
  })

  test('test_a_refused_brotli_is_never_sent', async ({ assert }) => {
    const { headers } = await get(SCRIPT, 'br;q=0, gzip')

    assert.equal(headers['content-encoding'], 'gzip')
  })

  test('test_a_compressed_answer_keeps_its_cache_policy_and_security_headers: {path}')
    .with([
      { path: SCRIPT, cacheControl: IMMUTABLE },
      { path: 'compressed-probe.json', cacheControl: SHORT_LIVED },
      { path: 'i18n/compressed-probe.json', cacheControl: NO_CACHE },
      { path: CATALOG, cacheControl: NO_CACHE },
      { path: '', cacheControl: NO_CACHE },
      { path: 'index.html', cacheControl: NO_CACHE },
      { path: 'some/client/route', cacheControl: NO_CACHE },
    ])
    .run(async ({ assert }, { path, cacheControl }) => {
      for (const { accepted, encoding } of ENCODINGS) {
        const { status, headers } = await get(path, accepted)

        assert.equal(status, 200)
        assert.equal(headers['content-encoding'], encoding)
        assert.equal(headers['cache-control'], cacheControl)
        assert.equal(
          headers['cdn-cache-control'],
          cacheControl === NO_CACHE ? 'no-store' : undefined
        )
        assert.equal(headers['x-robots-tag'], 'noindex, nofollow')
        for (const [name, value] of Object.entries(PROTECTIVE_HEADERS)) {
          assert.equal(headers[name.toLowerCase()], value)
        }
      }
    })

  test('test_a_compressed_answer_varies_on_the_accepted_encoding', async ({ assert }) => {
    // The plain answer too: a shared cache would give it to everybody.
    for (const path of [SCRIPT, 'index.html', 'some/client/route']) {
      for (const { accepted } of ENCODINGS) {
        const { headers } = await get(path, accepted)
        assert.equal(headers['vary'], 'Accept-Encoding', `${path} as ${accepted}`)
      }
    }
  })

  test('test_a_font_is_never_compressed_again', async ({ assert }) => {
    const { headers, body } = await get(FONT, 'br, gzip')

    assert.isUndefined(headers['content-encoding'])
    assert.isUndefined(headers['vary'])
    assert.equal(body.toString(), PROBES[FONT])
  })

  test('test_a_small_file_is_left_alone', async ({ assert }) => {
    const { headers, body } = await get(SMALL, 'br, gzip')

    assert.isUndefined(headers['content-encoding'])
    assert.equal(body.toString(), PROBES[SMALL])
  })

  test('test_the_decoded_body_equals_the_file_byte_for_byte', async ({ assert }) => {
    // The service worker hashes these bytes.
    for (const path of [...Object.keys(PROBES), 'index.html']) {
      const file = await readFile(app.publicPath(path))
      for (const { accepted, decode } of ENCODINGS) {
        const { headers, body } = await get(path, accepted)
        const decoded = headers['content-encoding'] ? decode(body) : body
        assert.isTrue(file.equals(decoded), `${path} as ${accepted}`)
      }
    }
  })

  test('test_an_unchanged_file_answers_304_in_every_encoding', async ({ assert }) => {
    const etags = new Set<string>()
    for (const { accepted } of ENCODINGS) {
      const first = await get(CATALOG, accepted)
      const { etag, 'last-modified': modified } = first.headers
      etags.add(etag!)

      const conditions: Record<string, string>[] = [
        { 'if-none-match': etag! },
        { 'if-modified-since': modified! },
      ]
      for (const condition of conditions) {
        const again = await get(CATALOG, accepted, condition)

        assert.equal(again.status, 304)
        assert.lengthOf(again.body, 0)
        assert.equal(again.headers.etag, etag)
        assert.equal(again.headers['cache-control'], NO_CACHE)
        assert.equal(again.headers['vary'], 'Accept-Encoding')
        assert.isUndefined(again.headers['content-encoding'])
      }
    }
    assert.equal(etags.size, ENCODINGS.length)
  })

  test('test_head_says_what_get_would_send', async ({ assert }) => {
    for (const { accepted, encoding } of ENCODINGS) {
      const { headers } = await get(SCRIPT, accepted)
      const head = await get(SCRIPT, accepted, {}, 'HEAD')

      assert.equal(head.status, 200)
      assert.lengthOf(head.body, 0)
      assert.equal(head.headers['content-encoding'], encoding)
      assert.equal(head.headers['content-length'], headers['content-length'])
      assert.equal(head.headers.etag, headers.etag)
    }
  })

  test('test_a_part_of_a_file_is_a_part_of_its_own_bytes', async ({ assert }) => {
    const { status, headers, body } = await get(SCRIPT, 'br', { range: 'bytes=3-9' })

    assert.equal(status, 206)
    assert.isUndefined(headers['content-encoding'])
    assert.equal(body.toString(), PROBES[SCRIPT].slice(3, 10))
  })

  test('test_a_failed_precondition_never_mislabels_the_bytes', async ({ assert }) => {
    // The static server gives up on it, so the shell answers.
    const { headers, body } = await get(SCRIPT, 'br', { 'if-match': '"another"' })

    assert.equal(headers['content-encoding'], 'br')
    assert.include(brotliDecompressSync(body).toString(), '<app-root')
  })

  test('test_the_compressed_copies_have_no_address_of_their_own', async ({ assert }) => {
    for (const path of [`${SCRIPT}.br`, `${COMPRESSED_FOLDER}/br/${SCRIPT}`]) {
      const { body } = await get(path)
      assert.include(body.toString(), '<app-root')
    }
  })

  test('test_the_snapshot_is_not_compressed_twice', async ({ assert, cleanup }) => {
    const files = await TreeFiles.create()
    cleanup(() => files.remove())
    const tree = await TreeFactory.create()
    await files.import(tree, syntheticTree({ personCount: 400 }))

    const { headers, body } = await get(`api/v1/trees/${tree.slug}/snapshot`, 'br, gzip', {
      cookie: unlockCookieFor(tree),
    })

    assert.equal(headers['content-encoding'], 'br')
    const stored = await Snapshot.findOrFail(tree.currentSnapshotId)
    assert.isTrue(body.equals(stored.payloadBr))
    assert.doesNotThrow(() => JSON.parse(brotliDecompressSync(body).toString()))
  })
})

test.group('Compressing the files', (group) => {
  let folder: string

  group.each.setup(async () => {
    folder = await mkdtemp(join(tmpdir(), 'monkiroots-compressed-'))
    await mkdir(join(folder, 'public'))
    return () => rm(folder, { recursive: true })
  })

  test('test_copies_of_files_that_are_gone_are_removed', async ({ assert }) => {
    const [source, target] = [join(folder, 'public'), join(folder, 'compressed')]
    await writeFile(join(source, 'old.js'), text('old'))
    await compressStaticFiles(source, target)
    await rm(join(source, 'old.js'))
    await writeFile(join(source, 'new.js'), text('new'))

    const count = await compressStaticFiles(source, target)

    assert.equal(count, 1)
    assert.isFalse(existsSync(join(target, 'br/old.js')))
    assert.isTrue(existsSync(join(target, 'br/new.js')))
    assert.isTrue(existsSync(join(target, 'gzip/new.js')))
  })

  test('test_the_copies_keep_the_mode_of_the_files_under_a_strict_umask', async ({ assert }) => {
    // The image runs as another user than the one that builds it.
    const umask = process.umask(0o022)
    await mkdir(join(folder, 'public/i18n'))
    await writeFile(join(folder, 'public/i18n/es.json'), text('texts'))
    process.umask(0o077)
    try {
      await compressStaticFiles(join(folder, 'public'), join(folder, 'compressed'))
    } finally {
      process.umask(umask)
    }

    const modeOf = (path: string) => (statSync(join(folder, path)).mode & 0o777).toString(8)
    for (const path of ['compressed', 'compressed/br', 'compressed/br/i18n']) {
      assert.equal(modeOf(path), '755', path)
    }
    assert.equal(modeOf('compressed/br/i18n/es.json'), '644')
  })

  test('test_the_command_runs_without_the_environment_of_the_server', ({ assert }) => {
    // As in the image build, which has no APP_KEY.
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      ['ace.js', 'static:compress', '--help'],
      { cwd: app.makePath(), env: { PATH: process.env.PATH }, encoding: 'utf8' }
    )

    assert.equal(status, 0, stderr)
    assert.include(stdout, 'static:compress')
  })
})
