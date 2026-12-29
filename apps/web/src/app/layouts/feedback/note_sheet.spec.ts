import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { FEEDBACK_TEXT_MAX } from '@monkiroots/shared'
import { FakeTreeServer, fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside, visitInside } from '../../../testing/inviting-visit'
import { spokenText } from '../../../testing/spoken-text'
import { TreeGate } from '../../core/tree/tree_gate'
import { TREE_LOCK_CHANNEL_NAME } from '../../core/tree/tree_lock_channel'
import { FeedbackNotes } from '../../core/visitor/feedback_notes'
import { VisitorAnswers } from '../../core/visitor/visitor_answers'

const DAD = '/persona/dad'

describe('NoteSheet', () => {
  beforeEach(() => localStorage.clear())
  afterEach(leaveInside)

  async function visit(address: string, server = new FakeTreeServer()) {
    const inside = await visitInside(address, server)
    const { harness, dialog, press, find } = inside
    const field = () => dialog()!.querySelector('textarea')!
    const type = async (text: string) => {
      field().value = text
      field().dispatchEvent(new Event('input'))
      await harness.fixture.whenStable()
    }
    const open = async () => {
      await press('note.offer')
      await vi.waitFor(() => expect(dialog()).not.toBeNull())
    }
    const close = async () => {
      dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))
      await harness.fixture.whenStable()
      expect(dialog()).toBeNull()
    }
    const sendButton = () => find('note.send') as HTMLButtonElement
    return { ...inside, field, type, open, close, sendButton }
  }

  it('test_a_note_on_a_person_says_whom_it_is_about_and_who_reads_it', async () => {
    const { open, dialog, field, sendButton } = await visit(DAD)
    await open()
    const says = spokenText(dialog())

    expect(says).toMatch(/^¿Algo no cuadra\? Sobre Krellan Glimworth /)
    expect(says).toContain('Solo lo lee quien cuida el árbol.')
    expect(says).toContain('0 de 1,000')
    expect(FEEDBACK_TEXT_MAX).toBe(1000)
    // One field and no question about who writes.
    expect(dialog()!.querySelectorAll('input, select, textarea')).toHaveLength(1)
    expect(field().labels![0].textContent).toBe('¿Qué no cuadra?')
    expect(sendButton().disabled).toBe(true)
  })

  it('test_a_note_arrives_and_is_thanked_without_a_promise_of_when', async () => {
    const server = new FakeTreeServer()
    server.ownVisitor = fakeVisitor({ name: 'Brixa Solmarín' })
    const { open, type, press, says, find, dialog, close } = await visit(DAD, server)
    await open()
    await vi.waitFor(() => expect(spokenText(dialog())).toContain('Le llega con tu nombre.'))
    await type('  Nació dos años antes.\n<b>Lo sé</b> por el acta. ')
    await press('note.send')

    await says('note.sent', /^Tu aviso ya le llegó a quien cuida el árbol\. Lo que mandaste/)
    expect(server.sentNotes).toEqual([
      ...[
        {
          personId: 'dad',
          page: 'person',
          text: 'Nació dos años antes.\nbLo sé/b por el acta.',
        },
      ],
    ])
    expect(spokenText(dialog()!.querySelector('h2')).replace(/[\u2068\u2069]/g, '')).toBe(
      'Gracias, Brixa'
    )
    expect(spokenText(dialog())).toContain('bLo sé/b por el acta.')
    expect(dialog()!.querySelector('b')).toBeNull()
    expect(document.activeElement).toBe(find('note.sent'))

    await close()
    await says('note.offer', /Avísale a quien cuida el árbol\.$/)
    expect(document.activeElement).toBe(find('note.offer'))
  })

  it('test_a_note_on_the_tree_is_about_nobody_and_says_what_is_legend', async () => {
    const server = new FakeTreeServer()
    const { open, dialog, type, press, appears, says } = await visit('/tu', server)
    await open()
    expect(spokenText(dialog())).toMatch(/^¿Algo no cuadra\? Sobre el árbol en general /)
    await says('note.legend', 'Lo de antes de 1400 es leyenda: nadie lo puede comprobar.')
    await type('Faltan fotos.')
    await press('note.send')
    await appears('note.sent')

    expect(server.sentNotes).toEqual([{ personId: null, page: null, text: 'Faltan fotos.' }])
    expect(spokenText(dialog()!.querySelector('h2'))).toBe('Gracias')
  })

  it('test_only_a_person_of_legend_has_that_remark', async () => {
    const { open, find, harness, close } = await visit(DAD)
    await open()
    expect(find('note.legend')).toBeNull()
    await close()

    await harness.navigateByUrl('/t/glim/persona/myth')
    await vi.waitFor(() => expect(spokenText(find('person.header'))).toContain('Zorvan'))
    await open()
    expect(find('note.legend')).not.toBeNull()
  })

  it.each([
    ['a lost answer', null, 'No llegó respuesta, así que no sabemos si tu aviso llegó'],
    ['too many', { status: 429, code: 'E_TOO_MANY_REQUESTS', retryAfter: 1200 }, '20 minutos'],
    ['full', { status: 409, code: 'E_TREE_FEEDBACK_FULL' }, 'no cabe otro'],
    ['invalid', { status: 422, code: 'E_INVALID_FEEDBACK' }, 'otras palabras'],
    ['failed', { status: 500, code: 'E_UNKNOWN' }, 'no sabemos si llegó'],
  ])(
    'test_a_refused_note_says_why_keeps_its_text_and_can_go_again: %s',
    async (_, refused, words) => {
      const server = new FakeTreeServer()
      const { open, type, press, says, field, appears } = await visit(DAD, server)
      await open()
      await type('Nació dos años antes.')
      if (refused === null) server.online = false
      server.refusedInbox = refused
      await press('note.send')

      await says('note.refused', new RegExp(words))
      await says('note.refused', /Lo que escribiste sigue aquí/)
      expect(field().value).toBe('Nació dos años antes.')
      await says('note.send', 'Intentar de nuevo')

      Object.assign(server, { online: true, refusedInbox: null })
      await press('note.send')
      await appears('note.sent')
      expect(server.sentNotes).toHaveLength(1)
    }
  )

  it('test_a_note_that_never_left_the_device_says_that_there_is_no_connection', async () => {
    const { open, type, press, says, server } = await visit(DAD)
    await open()
    await type('Nació dos años antes.')
    server.online = false
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    await press('note.send')

    await says('note.refused', /^No hay conexión\. .*Lo que escribiste sigue aquí/)
  })

  it('test_a_lost_answer_warns_that_the_note_may_arrive_twice', async () => {
    const { open, type, press, says, server } = await visit(DAD)
    await open()
    await type('Nació dos años antes.')
    server.online = false
    await press('note.send')

    await says('note.refused', /puede llegar dos veces/)
  })

  it('test_a_guest_who_gave_no_name_is_told_that_the_note_arrives_without_one', async () => {
    const server = new FakeTreeServer()
    server.ownVisitor = fakeVisitor({
      name: null,
      identity: { kind: 'other', personId: null, note: null },
    })
    const { open, dialog } = await visit(DAD, server)
    await open()

    await vi.waitFor(() => expect(spokenText(dialog())).toContain('Le llega sin tu nombre.'))
    expect(spokenText(dialog())).not.toContain('porque')
  })

  it('test_a_guest_who_only_said_which_person_they_are_is_not_told_that_nobody_will_know', async () => {
    const server = new FakeTreeServer()
    server.ownVisitor = fakeVisitor({
      name: null,
      identity: { kind: 'person', personId: 'dad' },
    })
    const { open, dialog, harness } = await visit(DAD, server)
    const own = vi.spyOn(TestBed.inject(VisitorAnswers), 'own')
    await open()
    await vi.waitFor(() => expect(own).toHaveBeenCalled())
    await own.mock.results[0].value
    await harness.fixture.whenStable()

    expect(spokenText(dialog())).toContain('Solo lo lee quien cuida el árbol.')
    expect(spokenText(dialog())).not.toContain('sin tu nombre')
  })

  it('test_a_text_that_is_too_long_is_not_cut_and_cannot_be_sent', async () => {
    const { open, type, dialog, field, sendButton } = await visit(DAD)
    await open()
    await type('x'.repeat(FEEDBACK_TEXT_MAX + 12))

    expect(field().value).toHaveLength(FEEDBACK_TEXT_MAX + 12)
    expect(spokenText(dialog())).toContain('Es muy largo: quita 12 letras.')
    expect(sendButton().disabled).toBe(true)
  })

  describe('closing with something typed', () => {
    it('test_it_is_kept_the_row_says_so_and_the_sheet_opens_with_it', async () => {
      const server = new FakeTreeServer()
      const { open, type, close, says, field } = await visit(DAD, server)
      await open()
      await type('Nació en ')
      await close()

      await says(
        'note.offer',
        '¿Algo no cuadra? Tienes un aviso sin terminar. Toca aquí para seguir. Si cierras la app, se pierde.'
      )
      expect(server.sentNotes).toEqual([])
      // Nowhere but in the memory of the tab.
      expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('Nació en')
      await open()
      expect(field().value).toBe('Nació en ')

      await type(' ')
      await close()
      await says('note.offer', /Avísale a quien cuida el árbol\.$/)
    })

    it('test_a_page_that_is_left_with_the_sheet_open_keeps_it_too', async () => {
      const { open, type, harness, says, appears } = await visit(DAD)
      await open()
      await type('Nació en ')
      await harness.navigateByUrl('/t/glim/tu')

      await appears('you.who')
      await says('note.offer', /Tienes un aviso sin terminar/)
    })

    it('test_on_another_page_it_comes_first_with_whom_it_was_about', async () => {
      const server = new FakeTreeServer()
      const { open, type, close, harness, dialog, field, appears, press, find } = await visit(
        DAD,
        server
      )
      await open()
      await type('Nació en 1948.')
      await close()
      await harness.navigateByUrl('/t/glim/tu')
      await open()

      await appears('note.unfinished')
      await vi.waitFor(() => expect(spokenText(dialog())).toContain('Sobre Krellan Glimworth'))
      expect(field().value).toBe('Nació en 1948.')

      await press('note.discard')
      expect(find('note.unfinished')).toBeNull()
      expect(field().value).toBe('')
      expect(document.activeElement).toBe(field())
      expect(spokenText(dialog())).toContain('Sobre el árbol en general')
    })

    describe('after an answer that never came', () => {
      async function lost() {
        const inside = await visit(DAD)
        await inside.open()
        await inside.type('Nació dos años antes.')
        inside.server.online = false
        await inside.press('note.send')
        await inside.says('note.refused', /puede llegar dos veces/)
        inside.server.online = true
        return inside
      }

      it('test_the_row_and_the_sheet_still_say_that_nobody_knows_whether_it_arrived', async () => {
        const { open, close, says, field, press, appears } = await lost()
        await close()

        await says(
          'note.offer',
          '¿Algo no cuadra? No sabemos si tu aviso llegó. Toca aquí para verlo. Si cierras la app, se pierde.'
        )
        await open()
        expect(field().value).toBe('Nació dos años antes.')
        await says('note.refused', /^No llegó respuesta.*puede llegar dos veces/)
        await says('note.send', 'Intentar de nuevo')

        await press('note.send')
        await appears('note.sent')
        await close()
        await says('note.offer', /Avísale a quien cuida el árbol\.$/)
      })

      it('test_on_another_page_it_is_not_called_unfinished', async () => {
        const { open, harness, says, find, press } = await lost()
        await harness.navigateByUrl('/t/glim/tu')
        await says('note.offer', /No sabemos si tu aviso llegó/)
        await open()

        await says('note.refused', /puede llegar dos veces/)
        expect(find('note.unfinished')).toBeNull()
        await press('note.discard')
        expect(find('note.refused')).toBeNull()
        await says('note.send', 'Enviar')
      })
    })

    it('test_closing_another_tree_in_another_tab_loses_nothing_typed_in_this_one', async () => {
      const { open, type, close, says, field } = await visit(DAD)
      const gate = TestBed.inject(TreeGate)
      await open()
      await type('Nació en 1948.')
      const otherTab = new BroadcastChannel(TREE_LOCK_CHANNEL_NAME)
      otherTab.postMessage('other')
      await vi.waitFor(() => expect(gate.timesClosed('other')).toBe(1))
      otherTab.close()
      await close()

      await says('note.offer', /Tienes un aviso sin terminar/)
      await open()
      expect(field().value).toBe('Nació en 1948.')
    })

    const bringBack = () =>
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))

    it('test_a_page_that_the_browser_brings_back_keeps_what_was_typed', async () => {
      const { open, type, says, field, find } = await visit(DAD)
      await open()
      await type('Nació en 1948.')
      const before = find('note.offer')
      bringBack()
      // Nothing of the tree is shown until the server has answered: it is another page then.
      await vi.waitFor(() => expect([null, before]).not.toContain(find('note.offer')))

      await says('note.offer', /Tienes un aviso sin terminar/)
      await open()
      expect(field().value).toBe('Nació en 1948.')
    })

    it('test_a_page_brought_back_after_its_tree_was_closed_keeps_nothing', async () => {
      const { open, type, server, appears } = await visit(DAD)
      await open()
      await type('Nació en 1948.')
      server.unlocked = false
      bringBack()
      await appears('unlock.passphrase')

      expect(TestBed.inject(FeedbackNotes).unsent('glim')).toBeNull()
    })

    it.each([
      ['arrives', null, /Avísale a quien cuida el árbol\.$/, 1],
      ['is refused', { status: 500, code: 'E_UNKNOWN' }, /Tienes un aviso sin terminar/, 0],
    ])(
      'test_a_note_on_its_way_when_its_page_is_left_is_not_offered_again: it %s',
      async (_, refused, after, arrived) => {
        const { open, type, sendButton, harness, server, says, find, dialog } = await visit(DAD)
        await open()
        await type('Nació en 1948.')
        let letGo!: () => void
        server.holdInbox = new Promise((resolve) => (letGo = resolve))
        sendButton().click()
        await harness.navigateByUrl('/t/glim/tu')

        await says('note.offer', /Tu aviso va en camino…$/)
        expect(TestBed.inject(FeedbackNotes).unsent('glim')).toBeNull()
        find('note.offer')!.click()
        TestBed.tick()
        expect(dialog()).toBeNull()

        server.refusedInbox = refused
        letGo()
        await says('note.offer', after)
        expect(server.sentNotes).toHaveLength(arrived)
      }
    )

    it('test_nothing_of_it_stays_when_the_tree_is_locked', async () => {
      const server = new FakeTreeServer()
      const { open, type, sendButton, appears } = await visit(DAD, server)
      const notes = TestBed.inject(FeedbackNotes)
      await open()
      await type('Nació en ')
      // On its way when the tree closes, and the answer never comes.
      let letGo!: () => void
      server.holdInbox = new Promise((resolve) => (letGo = resolve))
      sendButton().click()
      await TestBed.inject(TreeGate).close()
      await appears('unlock.passphrase')
      server.online = false
      letGo()
      await new Promise((resolve) => setTimeout(resolve, 20))

      expect(notes.unsent('glim')).toBeNull()
    })
  })

  it('test_the_keeper_writes_to_their_own_inbox', async () => {
    const server = new FakeTreeServer()
    server.keeper = true
    const { open, says, dialog, type, press } = await visit(DAD, server)
    await says('note.offer', '¿Algo no cuadra? Apúntalo en tu buzón.')
    await open()
    expect(spokenText(dialog())).toContain('Solo lo lees tú.')
    await type('Revisar el acta.')
    await press('note.send')
    await says('note.sent', /^Ya está en tu buzón\./)
  })

  it('test_nothing_typed_is_ever_in_the_address_or_in_the_title', async () => {
    const { open, type, press, appears } = await visit(DAD)
    await open()
    await type('Nació en otro lado.')
    await press('note.send')
    await appears('note.sent')

    expect(`${TestBed.inject(Router).url} ${document.title}`).not.toContain('otro lado')
  })
})
