import { ENTRY_LINK_PATH, entryLinkAddress, entryLinkPath, readEntrySecret } from './entry_link'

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
})
