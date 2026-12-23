import { test } from '@japa/runner'
import { join } from 'node:path'
import { portraitsFolder } from '#services/portraits_folder'

test.group('Folder of the portraits', () => {
  test('test_two_databases_in_one_folder_never_share_their_portraits', ({ assert }) => {
    const [family, trial] = ['family.sqlite', 'trial.sqlite'].map((name) =>
      portraitsFolder('/srv/app', join('/data', name))
    )

    assert.equal(family, '/data/portraits/family.sqlite')
    assert.equal(trial, '/data/portraits/trial.sqlite')
  })

  test('test_a_relative_database_starts_at_the_api', ({ assert }) => {
    assert.equal(portraitsFolder('/srv/app', 'tmp/a.sqlite'), '/srv/app/tmp/portraits/a.sqlite')
  })
})
