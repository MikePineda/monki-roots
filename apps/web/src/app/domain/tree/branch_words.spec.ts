import { GRANDPARENT_BRANCH_NAMES } from '@monkiroots/shared'
import en from '../../../../public/i18n/en.json'
import es from '../../../../public/i18n/es.json'
import { catalogText } from '../../../testing/catalog-text'
import { branchWord, sideKey, viewerSides, type ViewerSides } from './branch_words'

/** Every group of texts that has one for each of the four grandparents. */
function groupsByGrandparent(texts: unknown, path = ''): string[] {
  if (typeof texts !== 'object' || texts === null) return []
  const here = 'fathersFather' in texts ? [path] : []
  return [
    ...here,
    ...Object.entries(texts).flatMap(([key, value]) =>
      groupsByGrandparent(value, path === '' ? key : `${path}.${key}`)
    ),
  ]
}

const UNPLACED: ViewerSides[] = ['parentUnplaced', 'grandparentUnplaced']
const SIDED = /patern|matern|\b(?:father|mother)\b|\bpadre\b|\bmadre\b|papá|mamá/i

describe('what the four grandparents are called', () => {
  it('test_everybody_of_the_tree_and_a_child_of_one_of_them_has_both_sides_recorded', () => {
    expect([viewerSides(null), viewerSides({ steps: 1 })]).toEqual(['recorded', 'recorded'])
    expect([viewerSides({ steps: 2 }), viewerSides({ steps: 3 })]).toEqual(UNPLACED)
    expect(GRANDPARENT_BRANCH_NAMES.map((branch) => branchWord(branch, 'recorded'))).toEqual([
      ...GRANDPARENT_BRANCH_NAMES,
    ])
  })

  it('test_a_grandchild_who_did_not_say_through_whom_has_a_grandfather_and_a_grandmother', () => {
    const said = (sides: ViewerSides) =>
      GRANDPARENT_BRANCH_NAMES.map((branch) =>
        catalogText({ key: `cover.grandparent.${branchWord(branch, sides)}`, params: {} }, 'es')
      )

    expect(said('recorded')).toEqual([
      ...['Abuelo paterno', 'Abuela paterna', 'Abuelo materno', 'Abuela materna'],
    ])
    expect(said('parentUnplaced')).toEqual([
      ...['Abuelo', 'Abuela', 'Abuelo del otro lado', 'Abuela del otro lado'],
    ])
    expect(said('grandparentUnplaced')).toEqual([
      'Abuelo o abuela',
      'Otro abuelo o abuela',
      'Abuelo del otro lado',
      'Abuela del otro lado',
    ])
  })

  it('test_no_text_of_a_side_nobody_named_says_whose_side_it_is', () => {
    const groups = groupsByGrandparent(es)
    expect(groups).toEqual(groupsByGrandparent(en))
    expect(groups.length).toBeGreaterThan(10)

    for (const language of ['es', 'en'] as const) {
      for (const group of groups) {
        for (const sides of UNPLACED) {
          for (const branch of GRANDPARENT_BRANCH_NAMES) {
            const key = `${group}.${branchWord(branch, sides)}`
            const text = catalogText(
              { key, params: { name: 'Zed', count: '2', kinship: 'x' } },
              language
            )
            expect(text, key).not.toMatch(SIDED)
          }
        }
      }
    }
  })

  it('test_the_halves_of_a_fan_are_the_known_side_and_the_other_one', () => {
    const said = (sides: ViewerSides) =>
      (['father', 'mother'] as const).map((parent) =>
        catalogText({ key: sideKey(parent, sides), params: {} }, 'es')
      )

    expect(said('recorded')).toEqual(['Lado paterno', 'Lado materno'])
    for (const sides of UNPLACED) {
      expect(said(sides)).toEqual(['El lado que el árbol conoce', 'El otro lado'])
      expect(said(sides).join(' ')).not.toMatch(SIDED)
    }
  })
})
