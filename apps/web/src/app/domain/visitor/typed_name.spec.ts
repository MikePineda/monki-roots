import { LONGEST_TYPED_NAME, typedNameRead } from './typed_name'

describe('a typed name, as far as anybody reads it', () => {
  it('test_a_name_of_any_usual_length_is_read_whole', () => {
    expect(typedNameRead('Zelpha Glimworth Ñandrél')).toBe('Zelpha Glimworth Ñandrél')
    expect(typedNameRead('')).toBe('')
  })

  it('test_what_is_pasted_beyond_four_hundred_letters_is_not_read', () => {
    const pasted = 'z'.repeat(5000)

    expect(LONGEST_TYPED_NAME).toBe(400)
    expect(typedNameRead(pasted)).toBe('z'.repeat(400))
  })
})
