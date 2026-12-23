import { test } from '@japa/runner'
import { isWorthCompressing } from '#domain/static_compression'

const LARGE = 50_000

test.group('Static compression', () => {
  test('test_{$self}_is_worth_compressing')
    .with([
      'index.html',
      'main-HFSQMWGS.js',
      'styles-5INURTSO.css',
      'ngsw.json',
      'geo/world.json',
      'sprite/icons.svg',
      'manifest.webmanifest',
    ])
    .run(({ assert }, file) => assert.isTrue(isWorthCompressing(file, LARGE)))

  test('test_{$self}_is_compressed_already')
    .with(['fonts/a.woff2', 'icons/a.png', 'a.webp', 'a.jpg', 'a.js.gz', 'a.js.br', 'LICENSE'])
    .run(({ assert }, file) => assert.isFalse(isWorthCompressing(file, LARGE)))

  test('test_a_file_under_one_kilobyte_is_left_alone', ({ assert }) => {
    assert.isFalse(isWorthCompressing('theme-boot.js', 1023))
    assert.isTrue(isWorthCompressing('theme-boot.js', 1024))
  })
})
