import { descendantInvitationAddress, invitationAddress } from '../../../testing/links_people_hold'
import { treePath } from '../address/tree_path'
import { linesTo } from '../tree/descendant_line'
import { DEVICE_VIEWER_ID, relativeBetweenId } from '../tree/device_only_person'
import {
  ANCESTOR_KEY,
  GENERATIONS_KEY,
  INVITED_KEY,
  THROUGH_KEY,
  PARTNER_KEY,
  carriesInvitation,
  invitedViewer,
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
    expect(withoutInvitation()).toEqual({
      ...{ you: null, ancestor: null, through: null, partner: null, generations: null },
    })
  })

  describe('for a descendant', () => {
    const ORIGIN = 'https://trees.example.com'
    const unsaid = { line: null, partnerId: null }

    it('test_a_link_that_says_through_whom_names_the_ancestor_and_a_letter_for_each_step', () => {
      const said = {
        personId: 'dad',
        steps: 2,
        line: ['mother', 'father'],
        partnerId: null,
      } as const

      expect(descendantInvitationAddress(ORIGIN, 'glim', said)).toBe(
        'https://trees.example.com/t/glim?ancestor=dad&through=mf'
      )
    })

    it('test_a_link_names_the_partner_that_its_reader_descends_from_too', () => {
      const said = { personId: 'dad', steps: 1, line: ['father'], partnerId: 'mum' } as const

      expect(descendantInvitationAddress(ORIGIN, 'glim', said)).toBe(
        'https://trees.example.com/t/glim?ancestor=dad&through=f&partner=mum'
      )
    })

    it('test_a_link_whose_sender_did_not_say_through_whom_says_how_far_below_and_no_more', () => {
      const address = (steps: 1 | 2 | 3) =>
        descendantInvitationAddress(ORIGIN, 'glim', { personId: 'dad', steps, ...unsaid })

      expect(address(1)).toBe('https://trees.example.com/t/glim?ancestor=dad')
      expect(address(2)).toBe('https://trees.example.com/t/glim?ancestor=dad&generations=2')
      expect(address(3)).toBe('https://trees.example.com/t/glim?ancestor=dad&generations=3')
      // A partner without a line would be half of an answer: it is not written.
      expect(
        descendantInvitationAddress(ORIGIN, 'glim', {
          ...{ personId: 'dad', steps: 2, line: null, partnerId: 'mum' },
        })
      ).toBe(address(2))
    })

    it('test_the_keys_are_english_and_none_is_the_key_of_a_person_who_is_invited', () => {
      const address = new URL(
        descendantInvitationAddress(ORIGIN, 'the moors', {
          ...{ personId: 'a/b?ñ&c', steps: 3, partnerId: 'x&y=z' },
          line: ['father', 'mother', 'mother'],
        })!
      )
      const keys = [ANCESTOR_KEY, THROUGH_KEY, PARTNER_KEY, GENERATIONS_KEY]

      expect(keys).toEqual(['ancestor', 'through', 'partner', 'generations'])
      expect(keys).not.toContain(INVITED_KEY)
      expect(address.pathname).toBe(treePath('the moors'))
      expect([...address.searchParams]).toEqual([
        ['ancestor', 'a/b?ñ&c'],
        ['through', 'fmm'],
        ['partner', 'x&y=z'],
      ])
      expect(address.hash).toBe('')
    })

    it.each(
      ([1, 2, 3] as const).flatMap((steps) =>
        [null, ...linesTo('unknown', steps)].flatMap((line) =>
          (line === null ? [null] : [null, 'x y']).map((partnerId) => ({ steps, line, partnerId }))
        )
      )
    )('test_what_was_built_is_read_back: $steps, $line, $partnerId', (said) => {
      const of = { personId: 'a/b?ñ&c', ...said }
      const query = queryOf(descendantInvitationAddress(ORIGIN, 'glim', of)!)

      expect(readInvitation(query)).toEqual({ kind: 'descendant', ...of })
      expect(carriesInvitation(query)).toBe(true)
    })

    it('test_a_link_with_a_line_is_all_that_a_viewer_is_made_of_and_one_without_is_not', () => {
      const whole = readInvitation({ ancestor: 'dad', through: 'mf', partner: 'mum' })
      const partial = readInvitation({ ancestor: 'dad', generations: '2' })

      expect(whole?.kind === 'descendant' && invitedViewer(whole)).toEqual({
        ...{ personId: 'dad', line: ['mother', 'father'], partnerId: 'mum' },
      })
      expect(partial?.kind === 'descendant' && invitedViewer(partial)).toBeNull()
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

    it.each([
      ...['', 'x', 'mfmf', 'M', 'm f', 'm,f', ' m', 'padre'],
      ...[1, ['m', 'f'], ['m', 'm'], {}, true],
    ])('test_a_line_that_is_not_written_as_it_should_be_invites_nobody: %j', (line) => {
      // It does not fall back to asking: the sender meant something that cannot be read.
      expect(readInvitation({ ancestor: 'dad', through: line })).toBeNull()
      expect(carriesInvitation({ ancestor: 'dad', through: line })).toBe(true)
    })

    it('test_a_line_and_a_distance_that_disagree_invite_nobody', () => {
      expect(readInvitation({ ancestor: 'dad', through: 'mf', generations: '3' })).toBeNull()
      expect(readInvitation({ ancestor: 'dad', through: 'mf', generations: '2' })).toEqual({
        ...{ kind: 'descendant', personId: 'dad', steps: 2 },
        ...{ line: ['mother', 'father'], partnerId: null },
      })
    })

    it.each([
      [''],
      [['mum', 'aunt']],
      [7],
      [{}],
      ['dad'],
      [DEVICE_VIEWER_ID],
      [relativeBetweenId(1)],
    ])('test_a_partner_who_cannot_be_one_invites_nobody: %j', (partner) => {
      expect(readInvitation({ ancestor: 'dad', through: 'f', partner })).toBeNull()
      expect(carriesInvitation({ partner })).toBe(true)
    })

    it('test_a_partner_without_a_line_invites_nobody', () => {
      expect(readInvitation({ ancestor: 'dad', partner: 'mum' })).toBeNull()
      expect(readInvitation({ ancestor: 'dad', generations: '2', partner: 'mum' })).toBeNull()
    })

    it.each([[undefined], [null], [''], [['dad', 'mum']], [7], [{}]])(
      'test_an_address_without_an_ancestor_invites_no_descendant: %j',
      (ancestor) => {
        expect(readInvitation({ ancestor, generations: '2' })).toBeNull()
        expect(readInvitation({ ancestor, through: 'mf' })).toBeNull()
        expect(readInvitation({ ancestor })).toBeNull()
        expect(carriesInvitation({ generations: '2' })).toBe(true)
        expect(carriesInvitation({ through: 'mf' })).toBe(true)
      }
    )

    it.each([DEVICE_VIEWER_ID, relativeBetweenId(1), relativeBetweenId(2)])(
      'test_nobody_is_invited_as_a_descendant_of_a_device_only_person: %j',
      (personId) => {
        const partner = {
          personId: 'dad',
          steps: 1,
          line: ['father'],
          partnerId: personId,
        } as const

        expect(
          descendantInvitationAddress(ORIGIN, 'glim', { personId, steps: 1, ...unsaid })
        ).toBeNull()
        expect(descendantInvitationAddress(ORIGIN, 'glim', partner)).toBeNull()
        expect(readInvitation({ ancestor: personId, generations: '1' })).toBeNull()
        expect(readInvitation({ ancestor: personId, through: 'f' })).toBeNull()
      }
    )

    it.each(['ancestor=dad&generations=2', 'ancestor=dad&through=mf', 'through=mf', 'partner=mum'])(
      'test_an_address_that_names_its_reader_and_says_something_of_an_ancestor_invites_nobody: %s',
      (rest) => {
        const query = queryOf(`/t/glim?you=mum&${rest}`)

        expect(readInvitation(query)).toBeNull()
        expect(carriesInvitation(query)).toBe(true)
      }
    )
  })
})
