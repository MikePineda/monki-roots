import { treePath } from '../address/tree_path'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
import {
  ANCESTOR_KEY,
  GENERATIONS_KEY,
  INVITED_KEY,
  carriesInvitation,
  descendantInvitationAddress,
  invitationAddress,
  readInvitation,
  withoutInvitation,
} from './invitation_address'

/** The keys of an address as the router hands them over: a key written twice is a list. */
function queryOf(address: string): Record<string, unknown> {
  const { searchParams } = new URL(address, 'https://trees.example.com')
  return Object.fromEntries(
    [...new Set(searchParams.keys())].map((key) => {
      const values = searchParams.getAll(key)
      return [key, values.length === 1 ? values[0] : values]
    })
  )
}

describe('the address of an invitation', () => {
  it('test_an_invitation_is_the_cover_of_the_tree_with_the_id_of_who_is_invited', () => {
    expect(invitationAddress('https://trees.example.com', 'glim', 'dad')).toBe(
      'https://trees.example.com/t/glim?you=dad'
    )
  })

  it('test_the_key_is_english_and_the_id_is_written_as_in_the_page_of_a_person', () => {
    const address = new URL(invitationAddress('https://trees.example.com', 'the moors', 'a/b?ñ&c'))

    expect(INVITED_KEY).toBe('you')
    expect(address.pathname).toBe(treePath('the moors'))
    expect([...address.searchParams]).toEqual([['you', 'a/b?ñ&c']])
    expect(address.hash).toBe('')
  })

  it('test_what_was_built_is_read_back', () => {
    const address = invitationAddress('https://trees.example.com', 'glim', 'a/b?ñ&c')

    expect(readInvitation(queryOf(address))).toEqual({ kind: 'self', personId: 'a/b?ñ&c' })
    expect(carriesInvitation(queryOf(address))).toBe(true)
  })

  it.each([[undefined], [null], [''], [['dad', 'mum']], [['dad', 'dad']], [7], [{}]])(
    'test_an_address_that_names_nobody_invites_nobody: %j',
    (you) => {
      expect(readInvitation({ you })).toBeNull()
    }
  )

  it('test_a_key_written_twice_is_no_invitation_and_is_still_a_key_to_take_out', () => {
    const query = queryOf('/t/glim?you=dad&you=mum&grandparent=2')

    expect(readInvitation(query)).toBeNull()
    expect(carriesInvitation(query)).toBe(true)
    expect(carriesInvitation(queryOf('/t/glim?you='))).toBe(true)
  })

  it('test_an_address_without_the_key_carries_no_invitation', () => {
    expect(carriesInvitation(queryOf('/t/glim?grandparent=2'))).toBe(false)
    expect(carriesInvitation({})).toBe(false)
    expect(readInvitation({})).toBeNull()
  })

  it('test_taking_the_invitation_out_names_every_key_of_one', () => {
    expect(withoutInvitation()).toEqual({ you: null, ancestor: null, generations: null })
  })

  describe('for a descendant', () => {
    const ORIGIN = 'https://trees.example.com'

    it('test_an_invitation_for_a_child_is_the_cover_with_the_id_of_the_parent', () => {
      expect(descendantInvitationAddress(ORIGIN, 'glim', { personId: 'dad', steps: 1 })).toBe(
        'https://trees.example.com/t/glim?ancestor=dad'
      )
    })

    it.each([2, 3] as const)(
      'test_a_grandchild_and_a_great_grandchild_say_how_far_below_they_are: %s',
      (steps) => {
        expect(descendantInvitationAddress(ORIGIN, 'glim', { personId: 'dad', steps })).toBe(
          `https://trees.example.com/t/glim?ancestor=dad&generations=${steps}`
        )
      }
    )

    it('test_the_keys_are_english_and_none_is_the_key_of_a_person_who_is_invited', () => {
      const address = new URL(
        descendantInvitationAddress(ORIGIN, 'the moors', { personId: 'a/b?ñ&c', steps: 3 })!
      )

      expect([ANCESTOR_KEY, GENERATIONS_KEY]).toEqual(['ancestor', 'generations'])
      expect([ANCESTOR_KEY, GENERATIONS_KEY]).not.toContain(INVITED_KEY)
      expect(address.pathname).toBe(treePath('the moors'))
      expect([...address.searchParams]).toEqual([
        ['ancestor', 'a/b?ñ&c'],
        ['generations', '3'],
      ])
      expect(address.hash).toBe('')
    })

    it.each([1, 2, 3] as const)('test_what_was_built_is_read_back: %s', (steps) => {
      const of = { personId: 'a/b?ñ&c', steps }
      const query = queryOf(descendantInvitationAddress(ORIGIN, 'glim', of)!)

      expect(readInvitation(query)).toEqual({ kind: 'descendant', ...of })
      expect(carriesInvitation(query)).toBe(true)
    })

    it.each([
      ...['0', '4', '12', '1.0', '01', ' 2', '2 ', '-1', 'two', '', '²'],
      ...[2, ['2', '3'], ['2', '2'], {}, true],
    ])(
      'test_an_invitation_with_a_distance_that_is_not_allowed_asks_the_plain_question: %j',
      (generations) => {
        expect(readInvitation({ ancestor: 'dad', generations })).toBeNull()
        // It is still a key to take out of the address.
        expect(carriesInvitation({ ancestor: 'dad', generations })).toBe(true)
      }
    )

    it.each([[undefined], [null], [''], [['dad', 'mum']], [7], [{}]])(
      'test_an_address_without_an_ancestor_invites_no_descendant: %j',
      (ancestor) => {
        expect(readInvitation({ ancestor, generations: '2' })).toBeNull()
        expect(readInvitation({ ancestor })).toBeNull()
        expect(carriesInvitation({ generations: '2' })).toBe(true)
      }
    )

    it.each([DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)])(
      'test_nobody_is_invited_as_a_descendant_of_a_device_only_person: %j',
      (personId) => {
        expect(descendantInvitationAddress(ORIGIN, 'glim', { personId, steps: 1 })).toBeNull()
        expect(readInvitation({ ancestor: personId, generations: '1' })).toBeNull()
      }
    )

    it('test_an_address_that_names_its_reader_and_an_ancestor_invites_nobody', () => {
      const query = queryOf('/t/glim?you=mum&ancestor=dad&generations=2')

      expect(readInvitation(query)).toBeNull()
      expect(readInvitation({ you: 'mum', generations: '2' })).toBeNull()
      expect(carriesInvitation(query)).toBe(true)
    })
  })
})
