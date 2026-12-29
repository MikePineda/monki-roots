import { treePath } from '../address/tree_path'
import {
  INVITED_KEY,
  carriesInvitation,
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
    expect(withoutInvitation()).toEqual({ you: null })
  })
})
