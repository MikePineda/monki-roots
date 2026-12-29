import { test } from '@japa/runner'
import { isImportedPersonId } from '#domain/tree_import/imported_person_id'
import { parseTreeSource } from '#domain/tree_import/parse_tree_source'

const ref = (resourceId: string) => ({ resourceId })

test.group('Imported person id', () => {
  test('test_an_id_is_a_text_that_is_not_empty_and_has_no_white_space_around_it', ({ assert }) => {
    for (const id of ['a', 'device:you', 'two words', '0', 'ñ.1-2']) {
      assert.isTrue(isImportedPersonId(id), id)
    }
    for (const id of [
      ' device:you',
      'device:you ',
      '\ta',
      'a\n',
      '\u00a0a',
      ' ',
      '',
      null,
      7,
      [],
    ]) {
      assert.isFalse(isImportedPersonId(id), JSON.stringify(id))
    }
  })

  test('test_an_export_document_gives_nobody_an_id_with_white_space_around_it', ({ assert }) => {
    const { tree } = parseTreeSource({
      format: 'gedcomx-fs-export',
      version: 1,
      exportedAt: '2001-01-01T00:00:00.000Z',
      rootPersonId: ' device:you ',
      persons: [{ id: ' device:you' }, { id: 'father\n' }, { id: ' ' }, { id: '' }],
      preferredParents: [
        { child: ref(' device:you'), parent1: ref('\tfather'), parent2: ref(' ') },
      ],
      relationships: [
        {
          type: 'http://gedcomx.org/Couple',
          person1: ref(' device:you '),
          person2: ref(' absent '),
        },
      ],
    })

    assert.equal(tree.rootPersonId, 'device:you')
    assert.deepEqual(
      tree.persons.map(({ id }) => id),
      ['device:you', 'father']
    )
    assert.deepEqual(
      tree.parentLinks.map(({ childId, parentId }) => [childId, parentId]),
      [['device:you', 'father']]
    )
    assert.deepEqual(
      tree.couples.map(({ person1Id, person2Id }) => [person1Id, person2Id]),
      [['device:you', 'absent']]
    )
  })
})
