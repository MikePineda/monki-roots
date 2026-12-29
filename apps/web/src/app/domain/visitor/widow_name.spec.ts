import { nameWords } from './name_words'
import { withoutWidowhood } from './widow_name'

const read = (typed: string) => withoutWidowhood(nameWords(typed)).join(' ')

describe('a name that says itself that a widow writes it', () => {
  it.each([
    ['Carla Wexby viuda de Thorn', 'carla wexby'],
    ['Carla Wexby vda. de Thorn', 'carla wexby'],
    ['Carla Wexby Krell VDA de la Thorn Glim', 'carla wexby krell'],
    ['Carla Wexby viuda del Thorn', 'carla wexby'],
    // She said no surname of her own: the husband's is still not hers.
    ['Carla viuda de Thorn', 'carla'],
  ])('test_her_own_name_is_what_comes_before: %s', (typed, own) => {
    expect(read(typed)).toBe(own)
  })

  it.each([
    'Carla Wexby de Thorn',
    // "Viuda" as a surname, or as the end of one.
    'Carla de la Viuda de Thorn',
    'Carla Viuda Thorn',
    'Carla Wexby viuda',
    'Carla Wexby viuda de',
    'Viuda de Thorn',
    '',
  ])('test_any_other_name_is_left_as_it_is: %s', (typed) => {
    expect(read(typed)).toBe(nameWords(typed).join(' '))
  })
})
