import { test } from '@japa/runner'
import { isApiPath } from '#domain/is_api_path'

test.group('API paths', () => {
  test('test_{$self}_belongs_to_the_api')
    .with(['/api', '/api/', '/api/health'])
    .run(({ assert }, path) => assert.isTrue(isApiPath(path)))

  test('test_{$self}_belongs_to_the_web_app')
    .with(['/', '/apiary', '/tree/api', '/API'])
    .run(({ assert }, path) => assert.isFalse(isApiPath(path)))
})
