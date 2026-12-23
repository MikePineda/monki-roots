import assert from 'node:assert/strict'
import { test } from 'node:test'
import { smallTree } from '../../../testing/small_tree.ts'
import { factPerson } from './fact_person.ts'

const [living, gone, nameless] = smallTree({
  living: { living: true, givenName: 'Zelpha' },
  gone: { givenName: 'Zorvan', surname: 'Glimworth' },
  nameless: { givenName: ' ' },
}).persons

test('test_only_the_deceased_with_a_name_can_be_named', () => {
  assert.equal(factPerson(living), null)
  assert.equal(factPerson(nameless), null)
  assert.deepEqual(factPerson(gone), { id: 'gone', name: 'Zorvan Glimworth' })
})
