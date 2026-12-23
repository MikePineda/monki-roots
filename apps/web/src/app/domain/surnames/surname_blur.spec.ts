import { surnameBlur } from './surname_blur'

const at = (generation: number, withSurname: number, unshared: number) => ({
  ...{ generation, withSurname, unshared, ancestors: withSurname + 1 },
  distinct: unshared,
})

describe('surnameBlur', () => {
  it('test_the_blur_begins_where_eight_in_ten_share_their_surname_with_nobody', () => {
    const generations = [at(1, 2, 2), at(4, 19, 19), at(5, 20, 15), at(6, 40, 32), at(7, 60, 60)]

    expect(surnameBlur(generations)).toEqual({ generation: at(6, 40, 32), isBlur: true })
  })

  it('test_without_a_blur_it_is_the_generation_that_comes_closest', () => {
    const generations = [at(5, 20, 8), at(6, 40, 30), at(7, 40, 20)]

    expect(surnameBlur(generations)).toEqual({ generation: at(6, 40, 30), isBlur: false })
  })

  it('test_a_small_family_has_no_blur', () => {
    expect(surnameBlur([])).toBeNull()
    expect(surnameBlur([at(1, 2, 2), at(2, 4, 4)])).toBeNull()
  })
})
