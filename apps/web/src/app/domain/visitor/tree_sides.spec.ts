import { buildTreeGraph } from '@monkiroots/shared'
import { smallTree, type SmallTreePerson } from '@monkiroots/shared/testing'
import { treeSides } from './tree_sides'

const sidesOf = (persons: Record<string, SmallTreePerson>) =>
  treeSides(buildTreeGraph(smallTree(persons)), 'root')

const whole = {
  root: { father: 'dad', mother: 'mum', givenName: 'Zelpha', surname: 'Glimworth Ñandrél' },
  dad: { father: 'grandpa', mother: 'grandma', givenName: 'Krellan', surname: 'Glimworth' },
  mum: { father: 'mumsDad', mother: 'mumsMum', givenName: 'Quorina', surname: 'Ñandrél' },
  grandpa: { givenName: 'Íñigo', surname: 'Glimworth' },
  grandma: { givenName: 'Brisella', surname: 'Skrindle' },
  mumsDad: { givenName: 'Yortu', surname: 'Ñandrél' },
  mumsMum: { givenName: 'Ombria', surname: 'Vexlantis' },
}

describe('the two sides of a tree', () => {
  it('test_each_side_is_the_couple_above_a_parent_of_the_root_called_by_its_surname', () => {
    const { paternal, maternal } = sidesOf(whole)

    expect(paternal).toMatchObject({
      side: 'paternal',
      parent: { id: 'dad' },
      grandfather: { id: 'grandpa', name: 'Íñigo Glimworth' },
      grandmother: { id: 'grandma' },
      title: { kind: 'surname', surname: 'Glimworth' },
    })
    expect(maternal).toMatchObject({
      side: 'maternal',
      parent: { id: 'mum' },
      grandfather: { id: 'mumsDad' },
      grandmother: { id: 'mumsMum' },
      title: { kind: 'surname', surname: 'Ñandrél' },
    })
  })

  it('test_two_sides_with_one_surname_are_called_by_the_given_names_of_each_couple', () => {
    const { paternal, maternal } = sidesOf({
      ...whole,
      mum: { ...whole.mum, surname: 'GLIMWORTH' },
      mumsDad: { ...whole.mumsDad, surname: 'Glimworth' },
    })

    expect(paternal.title).toEqual({ kind: 'names', names: ['Íñigo', 'Brisella'] })
    expect(maternal.title).toEqual({ kind: 'names', names: ['Yortu', 'Ombria'] })
  })

  it('test_a_side_without_a_surname_is_called_by_its_given_names_and_the_other_keeps_its_own', () => {
    const { paternal, maternal } = sidesOf({
      ...whole,
      mum: { ...whole.mum, surname: '' },
      mumsDad: { ...whole.mumsDad, surname: '' },
    })

    expect(paternal.title).toEqual({ kind: 'surname', surname: 'Glimworth' })
    expect(maternal.title).toEqual({ kind: 'names', names: ['Yortu', 'Ombria'] })
  })

  it('test_a_parent_without_a_surname_takes_that_of_their_father', () => {
    const { maternal } = sidesOf({ ...whole, mum: { ...whole.mum, surname: '' } })

    expect(maternal.title).toEqual({ kind: 'surname', surname: 'Ñandrél' })
  })

  it('test_a_half_known_couple_is_called_by_the_one_the_tree_has', () => {
    const { maternal } = sidesOf({
      root: { father: 'dad', mother: 'mum' },
      dad: { givenName: 'Krellan', surname: 'Glimworth' },
      mum: { mother: 'mumsMum', givenName: 'Quorina', surname: 'Glimworth' },
      mumsMum: { givenName: 'Ombria', surname: 'Vexlantis' },
    })

    expect(maternal).toMatchObject({ grandfather: null, grandmother: { id: 'mumsMum' } })
    expect(maternal.title).toEqual({ kind: 'names', names: ['Ombria'] })
  })

  it('test_a_side_without_a_couple_is_called_by_its_parent', () => {
    const { paternal } = sidesOf({
      root: { father: 'dad', mother: 'mum' },
      dad: { givenName: 'Krellan', surname: 'Glimworth' },
      mum: { givenName: 'Quorina', surname: 'Glimworth' },
    })

    expect(paternal).toMatchObject({ parent: { id: 'dad' }, grandfather: null, grandmother: null })
    expect(paternal.title).toEqual({ kind: 'names', names: ['Krellan'] })
  })

  it('test_a_side_the_tree_says_nothing_about_has_no_name', () => {
    const { paternal, maternal } = sidesOf({ root: { mother: 'mum' }, mum: { givenName: '' } })

    expect(paternal).toEqual({
      ...{ side: 'paternal', parent: null, grandfather: null, grandmother: null },
      title: { kind: 'unknown' },
    })
    expect(maternal.title).toEqual({ kind: 'unknown' })
  })

  it('test_particles_and_accents_do_not_make_two_surnames_of_one', () => {
    const { paternal } = sidesOf({
      ...whole,
      dad: { ...whole.dad, surname: 'de la Nandrel' },
      grandpa: { ...whole.grandpa, surname: 'de la Nandrel' },
    })

    expect(paternal.title).toEqual({ kind: 'names', names: ['Íñigo', 'Brisella'] })
  })
})
