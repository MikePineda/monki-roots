import { treePath } from '../address/tree_path'
import { INVITED_KEY, invitationAddress, readInvitation } from './invitation_address'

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
    const address = new URL(invitationAddress('https://trees.example.com', 'glim', 'a/b?ñ&c'))

    expect(readInvitation(address.searchParams.get(INVITED_KEY))).toBe('a/b?ñ&c')
  })

  it.each([[undefined], [null], [''], [['dad', 'mum']], [7], [{}]])(
    'test_an_address_that_names_nobody_invites_nobody: %j',
    (value) => {
      expect(readInvitation(value)).toBeNull()
    }
  )
})
