import { annotateTree, personIndex, type TreeData } from '@monkiroots/shared'
import { smallTree } from '@monkiroots/shared/testing'
import { parentSurnames } from './parent_surnames'
import { VisitorFamily } from './visitor_family'

const familyOf = (tree: TreeData) => new VisitorFamily(annotateTree(tree), tree.rootPersonId)
const family = familyOf(
  smallTree({
    root: { living: true, father: 'pa', mother: 'ma', givenName: 'Zelpha', surname: 'Glimworth' },
    pa: { givenName: 'Feldrin', surname: 'de la Morplington Krell', father: 'grandpa' },
    ma: { givenName: 'Marva', surname: 'Wobble Thorn' },
    grandpa: { givenName: 'Anselm', surname: 'de la Morplington' },
    orphan: { living: true, givenName: 'Brundel', surname: 'Ombravel' },
    child: { living: true, father: 'nameless', givenName: 'Quorina', surname: 'Skrindle' },
    nameless: { givenName: 'Yortu' },
  })
)
const of = (id: string) => parentSurnames(family, personIndex(family.tree.graph, id))

describe('the first surnames of the parents of somebody', () => {
  it('test_each_parent_gives_the_words_of_their_first_surname', () => {
    // The father's is split by his own father's; the mother's field nobody could split.
    expect(of('root')).toEqual({ father: ['morplington'], mother: ['wobble'] })
  })

  it('test_a_parent_the_tree_does_not_have_or_has_without_a_surname_gives_none', () => {
    expect(of('orphan')).toEqual({ father: null, mother: null })
    expect(of('child')).toEqual({ father: null, mother: null })
    expect(of('pa')).toEqual({ father: ['morplington'], mother: null })
  })
})
