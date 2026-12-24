import { typedTree } from './typed_tree'

describe('the address of a tree as people type it', () => {
  it.each([
    [' glim ', 'glim'],
    ['Glim', 'glim'],
    ['/t/glim', 'glim'],
    ['t/glim', 'glim'],
    ['https://trees.example.com/t/glim/persona/x?a=1', 'glim'],
    ['https://trees.example.com/t/glim?a=1', 'glim'],
    ['', ''],
  ])('test_%s_is_%s', (typed, slug) => {
    expect(typedTree(typed)).toBe(slug)
  })
})
