import { test } from '@japa/runner'
import { cacheHeadersFor } from '#services/static_cache_policy'

const NO_CACHE = { 'Cache-Control': 'no-cache', 'CDN-Cache-Control': 'no-store' }
const IMMUTABLE = { 'Cache-Control': 'public, max-age=31536000, immutable' }
const SHORT_LIVED = { 'Cache-Control': 'public, max-age=3600' }

test.group('Static cache policy', () => {
  test('test_{$self}_is_never_cached')
    .with([
      'index.html',
      'ngsw-worker.js',
      'ngsw.json',
      'manifest.webmanifest',
      'i18n/es.json',
      '/i18n/en.json',
      'i18n\\es.json',
      'content/history/es.json',
      '/content/history/en.json',
      'content\\history\\es.json',
    ])
    .run(({ assert }, file) => assert.deepEqual(cacheHeadersFor(file), NO_CACHE))

  test('test_content_files_are_never_cached', ({ assert }) => {
    // Neither a name that looks hashed nor the depth of the folder matters.
    for (const file of ['content/index.json', 'content/history/chapter-SKJHZDS5.json']) {
      assert.deepEqual(cacheHeadersFor(file), NO_CACHE)
    }
    // Only the folder at the root of the public directory.
    assert.deepEqual(cacheHeadersFor('icons/content/a.svg'), SHORT_LIVED)
  })

  test('test_hashed_file_{$self}_is_immutable')
    .with([
      'main-HFSQMWGS.js',
      'chunk-D436evU6.js',
      'chunk-CtV_29Zq.js',
      'chunk--2w-atwU.js',
      'styles-5INURTSO.css',
      'media/font-ZK3A2D4Q.woff2',
    ])
    .run(({ assert }, file) => assert.deepEqual(cacheHeadersFor(file), IMMUTABLE))

  test('test_unhashed_file_{$self}_is_short_lived')
    .with([
      'favicon.ico',
      'theme-boot.js',
      'icons/icon-192.png',
      'icons/icon-maskable-512.png',
      'sprite/icons.svg',
      'icon-20261220.png',
      'chunk-maskable.js',
    ])
    .run(({ assert }, file) => assert.deepEqual(cacheHeadersFor(file), SHORT_LIVED))
})
