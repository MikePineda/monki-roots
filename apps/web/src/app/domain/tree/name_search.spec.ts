import { smallTree } from '@monkiroots/shared/testing'
import { foldName } from './folded_name'
import { buildNameIndex, searchNames } from './name_search'

const { persons } = smallTree({
  a: { givenName: 'Ombria', surname: 'Tarnablix' },
  b: { givenName: 'Blixa', surname: 'Quandrel' },
  c: { givenName: 'Yolzi', surname: 'Blixworth' },
  d: { givenName: 'Blixa', surname: 'Ångström' },
})
const index = buildNameIndex(persons)
const find = (text: string, distances = [0, 5, 3, 5], limit = 10) =>
  searchNames(index, Int32Array.from(distances), text, limit).map((row) => persons[row].id)

describe('name search', () => {
  it.each([
    ['Íñigo', 'inigo'],
    ['ÅNGSTRÖM', 'angstrom'],
    ['Łukasz Strauß', 'lukasz strauss'],
    ["  O'Fizz-Moor ", 'o fizz moor'],
    ['İpek', 'ipek'],
    ['—', ''],
  ])('test_names_fold_to_plain_lower_case: %s', (name, folded) => {
    expect(foldName(name)).toBe(folded)
  })

  it('test_search_ranks_prefix_matches_first', () => {
    // `a` is the closest, but "blix" is only inside its surname.
    expect(find('blix')).toEqual(['c', 'd', 'b', 'a'])
  })

  it('test_search_needs_every_word_in_any_order', () => {
    expect(find('quan blix')).toEqual(['b'])
    expect(find('blixa yolzi')).toEqual([])
  })

  it('test_search_puts_unreachable_persons_last_and_respects_the_limit', () => {
    expect(find('blix', [0, -1, 3, 5])).toEqual(['c', 'd', 'b', 'a'])
    expect(find('blix', [0, 5, 3, 5], 2)).toEqual(['c', 'd'])
    expect(find('blix', [0, 5, 3, 5], 0)).toEqual([])
  })
})
