import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import type { VisitorIdentity } from '@monkiroots/shared'
import { asDesktop } from '../../../testing/desktop-window'
import { FakeTreeServer, fakeNote, fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside, visitInside } from '../../../testing/inviting-visit'
import { setVisibility } from '../../../testing/page-visibility'
import { spokenText } from '../../../testing/spoken-text'
import { TreeGate } from '../../core/tree/tree_gate'

const ENTRIES = '/tu/buzon'
const NOTES = '/tu/buzon?list=notes'
const BRIXA = fakeVisitor({
  ...{ id: 7, name: 'Brixa Solmarín' },
  identity: { kind: 'descendant', ancestor: 'dad', through: 'f', partner: 'mum' },
})

function kept(rest: Partial<FakeTreeServer> = {}) {
  const server = new FakeTreeServer()
  return Object.assign(server, {
    keeper: true,
    visitors: [
      BRIXA,
      fakeVisitor({
        ...{ id: 6, name: null, side: 'maternal' },
        identity: { kind: 'other', personId: 'grandma', note: 'soy su ahijada' },
      }),
    ],
    notes: [
      fakeNote({ id: 5, visitor: BRIXA }),
      fakeNote({ id: 4, personId: null, page: null, text: 'Faltan fotos.', state: 'seen' }),
      fakeNote({ id: 3, personId: 'nobody', state: 'done', text: 'Era otra persona.' }),
    ],
    ...rest,
  })
}
const plain = (text: string) => text.replace(/[\u2068\u2069]/g, '')

describe('InboxPage', () => {
  let leaveTheDesktop: (() => void) | undefined

  beforeEach(() => localStorage.clear())
  afterEach(() => {
    leaveInside()
    leaveTheDesktop?.()
    leaveTheDesktop = undefined
  })

  async function visit(address: string, server = kept()) {
    const inside = await visitInside(address, server)
    const cards = () => inside.all('inbox.card').map((card) => plain(spokenText(card)))
    const read = (count: number) => vi.waitFor(() => expect(cards()).toHaveLength(count))
    /** What the app asked about notes and visitors. */
    const asked = () => server.requests.filter((one) => /feedback|visitors/.test(one))
    /** What had the focus is gone with its card. */
    const panelHasFocus = () =>
      vi.waitFor(() =>
        expect(document.activeElement).toBe(inside.host.querySelector('#inbox-panel'))
      )
    return { ...inside, server, cards, read, asked, panelHasFocus }
  }

  describe('for a guest', () => {
    it.each([ENTRIES, NOTES, '/you/inbox'])(
      'test_the_address_is_that_of_no_page_and_the_server_is_asked_nothing: %s',
      async (address) => {
        const { host, asked } = await visit(address, kept({ keeper: false }))

        // With its query, as an address that nobody knows takes it along too.
        expect(TestBed.inject(Router).url.split('?')[0]).toBe('/')
        expect(asked()).toEqual([])
        expect(spokenText(host)).not.toMatch(/buz[oó]n|aviso/i)
        expect(document.title).not.toMatch(/buz[oó]n/i)
      }
    )

    it('test_no_row_and_no_count_says_that_there_is_an_inbox', async () => {
      const { find, host, appears, asked } = await visit('/tu', kept({ keeper: false }))
      await appears('note.offer')

      expect(find('you.inbox')).toBeNull()
      expect(host.querySelector('rt-state-pill')).toBeNull()
      expect(spokenText(host)).not.toMatch(/buz[oó]n/i)
      expect(asked()).toEqual([])
    })

    it('test_a_tree_entered_again_by_a_link_leaves_the_page', async () => {
      const { read, server, host } = await visit(NOTES)
      await read(3)
      server.keeper = false
      await TestBed.inject(TreeGate).entered(server.summary())

      await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/'))
      expect(spokenText(host)).not.toContain('Nació dos años antes.')
    })
  })

  describe('the way there', () => {
    it('test_the_row_comes_first_and_says_how_many_are_new', async () => {
      const server = kept()
      server.notes = [fakeNote({ id: 1 }), fakeNote({ id: 2 }), fakeNote({ id: 3, state: 'seen' })]
      const { says, find, all } = await visit('/tu', server)

      await says('you.inbox', 'Buzón Quién ha entrado y qué te avisan. 2 nuevos')
      expect(find('you.help')!.querySelector('li [data-testid]')).toBe(find('you.inbox'))
      expect(find('you.inbox')!.getAttribute('href')).toBe('/t/glim/tu/buzon?list=notes')
      await says('topLine.you', /2 nuevos$/)
      await says('topLine.settings', /2 nuevos$/)
      // The keeper has the inbox itself: no offer to write to it here.
      expect(all('note.offer')).toEqual([])
    })

    it('test_with_nothing_new_there_is_no_count_and_it_opens_on_who_came_in', async () => {
      const { appears, host } = await visit('/tu', kept({ notes: [] }))
      const row = await appears('you.inbox')

      expect(row.getAttribute('href')).toBe('/t/glim/tu/buzon')
      expect(host.querySelector('rt-state-pill')).toBeNull()
    })
  })

  describe('who came in', () => {
    it('test_each_entry_says_who_they_are_in_a_sentence_and_leads_to_whom_they_named', async () => {
      const { cards, read, all, find } = await visit(ENTRIES)
      await read(2)

      await vi.waitFor(() =>
        expect(cards()[0]).toMatch(
          /^Dice llamarse Brixa Solmarín Dice ser hijo o hija de Krellan Glimworth y de Quorina Ñandrél\. /
        )
      )
      expect(cards()[0]).toContain('Si falta, se agrega donde armas el árbol, no en esta app.')
      expect(cards()[1]).toMatch(
        /^No dijo su nombre Otro parentesco, cerca de Brisella Skrindle\. Lo dijo así: soy su ahijada .*Viene del lado de la mamá de Zelpha Glimworth\. /
      )
      expect(cards()[0]).toMatch(/Hoy, \d\d:\d\d Borrar$/)
      expect(all('inbox.person').map((one) => one.getAttribute('href'))).toEqual([
        ...['/t/glim/persona/dad', '/t/glim/persona/mum', '/t/glim/persona/grandma'],
      ])
      expect(find('inbox.empty')).toBeNull()
    })

    it.each(['phone', 'desktop'])(
      'test_no_label_passes_a_typed_name_off_as_the_words_of_the_app: %s',
      async (size) => {
        if (size === 'desktop') leaveTheDesktop = asDesktop()
        const nameless = fakeVisitor({ id: 6, name: null })
        const { read, all, press, dialog } = await visit(
          ENTRIES,
          kept({ visitors: size === 'desktop' ? [BRIXA] : [BRIXA, nameless] })
        )
        await read(size === 'desktop' ? 1 : 2)
        const labels = (id: string) =>
          all(id).map((one) => plain(one.getAttribute('aria-label') ?? ''))
        const none = size === 'desktop' ? [] : ['No dijo su nombre']

        expect(labels('inbox.card')).toEqual(['Dice llamarse Brixa Solmarín', ...none])
        expect(labels('inbox.erase')).toEqual([
          'Borrar: Dice llamarse Brixa Solmarín',
          ...none.map((name) => `Borrar: ${name}`),
        ])
        await press('inbox.erase')
        expect(plain(spokenText(dialog()))).toContain('Dice llamarse Brixa Solmarín')
      }
    )

    it('test_an_entry_whose_person_left_the_tree_does_not_say_that_they_are_in_it', async () => {
      const gone = fakeVisitor({ identity: { kind: 'person', personId: 'nobody' } })
      const { cards, read } = await visit(ENTRIES, kept({ visitors: [gone] }))
      await read(1)

      await vi.waitFor(() => expect(cards()[0]).toContain('alguien que ya no está en el árbol.'))
      expect(cards()[0]).not.toContain('ya está en el árbol')
    })

    it('test_with_nobody_yet_the_way_on_is_to_invite', async () => {
      const { press, says, dialog } = await visit(ENTRIES, kept({ visitors: [] }))
      await says('inbox.empty', /^Todavía no entra nadie /)
      await press('inbox.invite')
      expect(dialog()?.closest('[data-testid]')?.getAttribute('data-testid')).toBe('invite')
    })

    it('test_erasing_asks_once_and_takes_the_entry_away', async () => {
      const { press, read, says, server, dialog, panelHasFocus } = await visit(ENTRIES)
      await read(2)
      await press('inbox.erase')
      expect(spokenText(dialog())).toContain('retira el enlace con el que entró')
      await press('erase.keep')
      expect(server.visitors).toHaveLength(2)

      await press('inbox.erase')
      await press('erase.confirm')
      await read(1)
      await says('inbox.said', 'Listo. Se borró.')
      expect(server.visitors.map(({ id }) => id)).toEqual([6])
      await panelHasFocus()
    })
  })

  describe('the notes', () => {
    it('test_a_note_says_whom_it_is_about_who_sent_it_and_how_it_stands', async () => {
      const { cards, read, host } = await visit(NOTES)
      await read(3)
      await vi.waitFor(() => expect(cards()[0]).toContain('Krellan Glimworth'))

      expect(cards()[0]).toMatch(
        /Nuevo Nació dos años antes\. Lo mandó: Brixa Solmarín Dice ser hijo o hija de Krellan .+ Hoy, \d\d:\d\d Visto Resuelto Borrar$/
      )
      expect(cards()[1]).toMatch(
        /^El árbol en general Visto Faltan fotos\. No sabemos quién lo mandó .+ Resuelto Borrar$/
      )
      // Whoever left the tree with a later import has no page to go to.
      await vi.waitFor(() =>
        expect(cards()[2]).toMatch(
          /^Alguien que ya no está en el árbol Resuelto Era otra persona\./
        )
      )
      const links = [...host.querySelectorAll('[data-testid="inbox.card"] a')]
      expect(links.map((one) => one.getAttribute('href'))).toEqual(['/t/glim/persona/dad'])
    })

    it('test_a_note_is_marked_and_the_focus_stays_on_its_card', async () => {
      const { press, read, says, server, all, find } = await visit(NOTES)
      await read(3)
      await says('inbox.list.notes', 'Avisos · 1 nuevo')
      await press('inbox.mark.seen')

      await says('inbox.said', 'Marcado como visto: Krellan Glimworth')
      expect(server.notes[0].state).toBe('seen')
      await says('inbox.list.notes', 'Avisos')
      await vi.waitFor(() => expect(document.activeElement).toBe(all('inbox.card')[0]))
      expect(find('inbox.mark.seen')).toBeNull()

      await press('inbox.mark.done')
      await says('inbox.said', 'Marcado como resuelto: Krellan Glimworth')
      expect(server.notes[0].state).toBe('done')
    })

    it.each([
      ['offline', null, /^No llegó respuesta/],
      ['failed', { status: 500, code: 'E_UNKNOWN' }, /^Algo falló/],
    ])('test_a_change_that_did_not_arrive_says_so_on_its_card: %s', async (_, refused, words) => {
      const { press, read, says, server } = await visit(NOTES)
      await read(3)
      if (refused === null) server.online = false
      server.refusedInbox = refused
      await press('inbox.mark.done')
      await says('inbox.problem', words)
      expect(server.notes[0].state).toBe('new')
    })

    it('test_a_note_that_somebody_erased_meanwhile_goes_and_says_why', async () => {
      const { press, read, says, server } = await visit(NOTES)
      await read(3)
      server.notes = server.notes.slice(1)
      await press('inbox.mark.done')

      await says('inbox.said', 'Ya no está en el buzón.')
      await read(2)
      await says('inbox.list.notes', 'Avisos')
    })

    it('test_an_erasing_without_an_answer_says_that_nobody_knows_and_reads_again', async () => {
      const { press, read, says, server, panelHasFocus } = await visit(NOTES)
      await read(3)
      await press('inbox.erase')
      server.online = false
      await press('erase.confirm')
      await says('erase.failed', /^No llegó respuesta, así que no sabemos si se borró\./)

      // It had arrived after all.
      Object.assign(server, { online: true, notes: server.notes.slice(1) })
      await press('erase.keep')
      await read(2)
      await says('inbox.said', 'Listo. Se borró.')
      await panelHasFocus()
    })

    it('test_erasing_again_after_a_lost_answer_blames_nobody', async () => {
      const { press, read, says, server, panelHasFocus } = await visit(NOTES)
      await read(3)
      await press('inbox.erase')
      server.online = false
      await press('erase.confirm')
      await says('erase.failed', /^No llegó respuesta/)
      Object.assign(server, { online: true, notes: server.notes.slice(1) })
      await press('erase.confirm')

      await says('inbox.said', 'Ya no está en el buzón.')
      await panelHasFocus()
    })

    it('test_the_list_takes_the_focus_also_when_it_is_read_before_the_question_is_drawn_closed', async () => {
      const { press, read, appears, server, dialog, panelHasFocus } = await visit(NOTES)
      await read(3)
      await press('inbox.erase')
      const answered = vi.mocked(globalThis.fetch).getMockImplementation()!
      const wasCovered: boolean[] = []
      vi.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
        const answer = await answered(input, init)
        if (init?.method !== 'DELETE') wasCovered.push(dialog() !== null)
        return answer
      })
      ;(await appears('erase.confirm')).click()

      await read(2)
      expect(server.notes).toHaveLength(2)
      // The order that lost it: the page was still inert when the list had been read.
      expect(wasCovered).toEqual([true])
      await panelHasFocus()
    })

    it('test_a_typed_name_is_never_taken_for_what_the_app_says_of_nobody', async () => {
      const visitors = ['No dijo su nombre', null].map((name, id) => fakeVisitor({ id, name }))
      const { read, cards } = await visit(ENTRIES, kept({ visitors }))
      await read(2)
      expect(cards()[0]).toMatch(/^Dice llamarse No dijo su nombre /)
      expect(cards()[1]).toMatch(/^No dijo su nombre /)
    })

    it('test_what_was_typed_is_text_whatever_it_looks_like', async () => {
      const typed = '{{name}} <img src=x> https://example.com 👵🏽 שלום ' + 'x'.repeat(300)
      const identity: VisitorIdentity = { kind: 'other', personId: null, note: '{{name}} «שלום»' }
      const visitor = fakeVisitor({ name: 'שלום {{count}}', identity })
      const server = kept({ notes: [fakeNote({ personId: null, text: typed, visitor })] })
      const { cards, read, host } = await visit(NOTES, server)
      await read(1)

      expect(cards()[0]).toContain(typed)
      const quoted = [...host.querySelectorAll('[data-testid="inbox.card"] blockquote')]
      expect(quoted.map((one) => one.textContent?.trim())).toEqual([
        ...[typed, 'שלום {{count}}', '{{name}} «שלום»'],
      ])
      expect(host.querySelectorAll('[data-testid="inbox.card"] :is(a, img)')).toHaveLength(0)
    })
  })

  it('test_the_rest_comes_a_page_at_a_time_and_the_focus_goes_to_the_first_new_one', async () => {
    const notes = Array.from({ length: 5 }, (_, at) =>
      fakeNote({ id: 9 - at, text: `Aviso ${at}` })
    )
    const { press, read, says, all, find } = await visit(NOTES, kept({ notes, perPage: 2 }))
    await read(2)
    await says('inbox.shown', '2 de 5')
    await press('inbox.more')
    await read(4)
    await vi.waitFor(() => expect(document.activeElement).toBe(all('inbox.card')[2]))
    await press('inbox.more')
    await read(5)
    expect(find('inbox.more')).toBeNull()
  })

  it.each([
    ['offline', null, 'No hay conexión Conéctate para ver tu buzón. Intentar de nuevo'],
    ['failed', { status: 500, code: 'E_UNKNOWN' }, /^No pudimos abrir tu buzón/],
  ])(
    'test_a_list_that_cannot_be_read_says_why_and_offers_another_try: %s',
    async (_, why, words) => {
      const { harness, press, read, says, server, find } = await visit('/tu')
      await says('you.inbox', /1 nuevo$/)
      if (why === null) server.online = false
      server.refusedInbox = why
      await harness.navigateByUrl(`/t/glim${NOTES}`)
      await says('inbox.unread', words)

      Object.assign(server, { online: true, refusedInbox: null })
      await press('inbox.again')
      await read(3)
      expect(find('inbox.unread')).toBeNull()
    }
  )

  it('test_the_tabs_change_the_list_and_the_address_says_which_and_nothing_else', async () => {
    const { press, read, cards } = await visit(ENTRIES)
    await read(2)
    await press('inbox.list.notes')
    await read(3)
    expect(TestBed.inject(Router).url).toBe('/t/glim/tu/buzon?list=notes')
    expect(document.title).not.toMatch(/Brixa|Krellan/)

    await press('inbox.list.entries')
    await vi.waitFor(() => expect(cards()[0]).toContain('Brixa'))
    expect(TestBed.inject(Router).url).toBe('/t/glim/tu/buzon')
  })

  it('test_coming_back_to_the_app_reads_what_arrived_and_keeps_the_rest_without_a_connection', async () => {
    const { read, server, says } = await visit(NOTES)
    await read(3)
    server.notes = [fakeNote({ id: 8, text: 'Otro.' }), ...server.notes]
    setVisibility('visible')
    await read(4)

    server.online = false
    setVisibility('visible')
    await says('inbox.stale', 'No hay conexión. Ves lo que ya se había abierto.')
    await read(4)
  })

  it('test_nothing_that_people_typed_is_kept_on_the_device_or_after_the_tree_is_locked', async () => {
    const { read, host, appears } = await visit(NOTES)
    await read(3)
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(/Brixa|dos años/)

    await TestBed.inject(TreeGate).close()
    await appears('unlock.passphrase')
    expect(spokenText(host)).not.toMatch(/Brixa|dos años/)
  })

  it('test_a_desktop_shows_the_chosen_one_whole_beside_the_list', async () => {
    leaveTheDesktop = asDesktop()
    const { read, all, cards, press, says } = await visit(NOTES)
    await read(1)
    const current = () => all('inbox.row').map((row) => row.getAttribute('aria-current'))
    expect(all('inbox.row')).toHaveLength(3)
    expect(current()).toEqual(['true', null, null])

    await press('inbox.row', 1)
    expect(current()).toEqual([null, 'true', null])
    expect(cards()[0]).toMatch(/^Aviso sobre El árbol en general Visto Faltan fotos\./)
    expect(document.activeElement).toBe(all('inbox.card')[0])

    expect(spokenText(all('inbox.row')[0])).toContain('Nació dos años antes.')
    const mark = all('inbox.mark.done')[0]
    expect(spokenText(mark)).toBe('Marcar como resuelto')
    expect(mark.getAttribute('aria-label')).toMatch(/^Marcar como resuelto: /)
    await press('inbox.mark.done')
    await says('inbox.said', 'Marcado como resuelto: El árbol en general')
    expect(current()).toEqual([null, 'true', null])
  })
})
