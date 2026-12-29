import { FAKE_SECRET } from '../../../testing/visitor-requests'
import { ENTRY, openLink, visitedServer } from '../../../testing/entry-visit'
import { fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside } from '../../../testing/inviting-visit'
import { settledTree } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit, rememberViewer } from '../../../testing/who-is-asked'

describe('the page of somebody who came in by a link', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  const guest = () => {
    const server = visitedServer()
    server.unlocked = true
    return server
  }

  it('test_it_says_who_they_said_they_are_as_they_typed_it_and_that_it_arrived', async () => {
    rememberViewer('uncle')
    const server = guest()
    server.ownVisitor = fakeVisitor({
      name: 'tavrik glimworth',
      identity: { kind: 'person', personId: 'uncle' },
    })
    const { appears, says } = await openLink({ server, address: '/t/glim/tu' })

    await says('you.who', /Tavrik Glimworth Skrindle/)
    await says('you.told', /tavrik glimworth/)
    const told = await appears('you.told')
    expect(told.querySelector('blockquote')!.textContent.trim()).toBe('tavrik glimworth')
    await says('you.toldState', 'Quien cuida el árbol ya lo sabe.')
  })

  it('test_correcting_it_asks_again_and_sends_the_new_answer', async () => {
    rememberViewer('uncle')
    const { appears, find, press, type, server, says, url } = await openLink({
      server: guest(),
      address: '/t/glim/tu',
    })
    await says('you.who', /Corregir/)
    const correct = find('you.who')!.querySelector('button')!
    expect(spokenText(correct)).toBe('Corregir')
    expect(correct.hasAttribute('aria-haspopup')).toBe(false)
    correct.click()

    await press('entry.side.maternal')
    await type('entry.name.field', 'Ombria Lucía Ñandrél Vexlantis')
    await press('entry.name.candidate')
    await press('entry.confirm.yes')
    await says('entry.title', /Listo, Ombria/)
    expect(server.saidAnswers.map(({ identity }) => identity)).toEqual([
      { kind: 'person', personId: 'aunt' },
    ])
    await press('entry.result.enter')
    await appears('topLine')
    expect(url()).toBe('/t/glim')
  })

  it('test_somebody_without_a_place_in_the_tree_is_not_told_that_they_only_look', async () => {
    notAFirstVisit()
    const server = guest()
    server.ownVisitor = fakeVisitor({
      identity: { kind: 'other', personId: null, note: 'Soy vecina de la abuela' },
    })
    const { says, find, host, harness } = await openLink({ server, address: '/t/glim/tu' })
    await says('you.told', /Soy vecina de la abuela/)
    await settledTree(harness.fixture)

    expect(host.textContent).not.toMatch(/solo miras|solo quiero mirar|decir quién soy/i)
    expect(find('topLine.act')).toBeNull()
  })

  it('test_who_am_i_is_the_question_of_their_first_visit', async () => {
    rememberViewer('uncle')
    const { appears, url } = await openLink({ server: guest(), address: '/t/glim/quien-soy' })
    await appears('entry.side')

    expect(url()).toBe(`${ENTRY}?step=side`)
  })

  it('test_closing_the_tree_says_how_they_come_back_and_never_shows_the_door_of_the_keeper', async () => {
    rememberViewer('uncle')
    const { says, press, appears, find, url } = await openLink({
      server: guest(),
      address: `/t/glim/tu`,
    })
    await says('you.closeDetail', /Para volver, abre otra vez el enlace de la familia/)
    await press('you.close')
    await appears('entry.again')

    expect(find('unlock.form')).toBeNull()
    expect(url()).toBe(ENTRY)
  })

  it('test_a_tree_closed_elsewhere_leads_them_to_open_their_link_again', async () => {
    const { press, appears, find, server } = await openLink({
      address: `${ENTRY}#${FAKE_SECRET}`,
    })
    await press('entry.enter')
    await appears('entry.side')
    server.unlocked = false
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    await appears('entry.again')

    expect(find('unlock.form')).toBeNull()
  })

  it('test_whoever_keeps_the_tree_has_the_words_they_always_had', async () => {
    rememberViewer('uncle')
    const server = guest()
    server.keeper = true
    const { says, find, harness } = await openLink({ server, address: '/t/glim/tu' })
    await says('you.closeDetail', 'Se borra de este dispositivo. Para volver necesitas la frase.')
    await settledTree(harness.fixture)

    expect(find('you.told')).toBeNull()
    expect(find('you.toldState')).toBeNull()
    expect(server.requests.filter((one) => one.endsWith('/visitor'))).toEqual([])
    await says('you.who', /Cambiar$/)
  })
})
