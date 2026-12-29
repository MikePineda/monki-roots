import {
  ENTRY_LINK_PATH,
  entryLinkAddress,
  entryLinkPath,
  readEntryLink,
  readEntrySecret,
} from './entry_link'

/** The shape of a secret, with nothing secret in it. */
const SECRET = `mr_in_${'aB3-_'.repeat(8)}xyz`

describe('the link that lets a relative into a tree', () => {
  it('test_it_leads_to_one_page_of_the_tree', () => {
    expect(ENTRY_LINK_PATH).toBe('invitacion')
    expect(entryLinkPath('glim')).toBe('/t/glim/invitacion')
    expect(entryLinkPath('los glim')).toBe('/t/los%20glim/invitacion')
  })

  it('test_the_secret_is_the_fragment_of_the_address_and_nothing_else_of_it', () => {
    const address = new URL(entryLinkAddress('https://tree.example.com', 'glim', SECRET))

    expect(address.href).toBe(`https://tree.example.com/t/glim/invitacion#${SECRET}`)
    expect(address.hash).toBe(`#${SECRET}`)
    expect(`${address.origin}${address.pathname}${address.search}`).not.toContain('mr_in_')
    expect(address.search).toBe('')
  })

  it('test_a_secret_is_read_from_a_fragment_with_or_without_its_mark', () => {
    expect(readEntrySecret(`#${SECRET}`)).toBe(SECRET)
    expect(readEntrySecret(SECRET)).toBe(SECRET)
    expect(
      readEntrySecret(new URL(entryLinkAddress('https://a.example.com', 'g', SECRET)).hash)
    ).toBe(SECRET)
  })

  it.each([
    ['nothing', ''],
    ['only the mark', '#'],
    ['another text', '#top'],
    ['a shortened secret', `#${SECRET.slice(0, -1)}`],
    ['a longer one', `#${SECRET}a`],
    ['another beginning', `#mr_xx_${SECRET.slice(6)}`],
    ['two marks', `##${SECRET}`],
    ['a query behind it', `#${SECRET}?a=1`],
    ['an encoded letter', `#${SECRET.slice(0, -3)}%41`],
    ['spaces', `# ${SECRET}`],
  ])('test_%s_is_not_a_secret', (_, fragment) => {
    expect(readEntrySecret(fragment)).toBeNull()
  })

  it('test_a_link_is_read_from_an_address_with_the_tree_it_opens', () => {
    const made = new URL(entryLinkAddress('https://tree.example.com', 'los glim', SECRET))

    expect(readEntryLink(`/t/glim/invitacion#${SECRET}`)).toEqual({ slug: 'glim', secret: SECRET })
    expect(readEntryLink(`${made.pathname}${made.search}${made.hash}`)).toEqual({
      slug: 'los glim',
      secret: SECRET,
    })
    expect(readEntryLink(`/t/glim/invitacion?lang=en&a=%23#${SECRET}`)?.slug).toBe('glim')
  })

  it('test_a_link_counts_on_whatever_page_of_its_tree_a_redirect_left_it', () => {
    for (const address of ['/t/glim', '/t/glim/', '/t/glim?you=dad', '/t/glim/hilo/x?a=1']) {
      expect(readEntryLink(`${address}#${SECRET}`), address).toEqual({
        slug: 'glim',
        secret: SECRET,
      })
    }
  })

  it.each([
    ['an address without a fragment', '/t/glim/invitacion'],
    ['a fragment that is no secret', '/t/glim/invitacion#top'],
    ['a secret in the query', `/t/glim/invitacion?s=${SECRET}`],
    ['a secret in the path', `/t/glim/${SECRET}`],
    ['an address of no tree', `/#${SECRET}`],
    ['the page of another thing', `/conectar#${SECRET}`],
    ['a tree without a slug', `/t/#${SECRET}`],
    ['a path that only looks like a tree', `/x/t/glim#${SECRET}`],
    ['a whole address with its origin', `https://tree.example.com/t/glim#${SECRET}`],
    ['a slug that is no text', `/t/%E0%A4%A/invitacion#${SECRET}`],
    ['two fragments', `/t/glim#a#${SECRET}`],
  ])('test_%s_has_no_link', (_, address) => {
    expect(readEntryLink(address)).toBeNull()
  })
})
