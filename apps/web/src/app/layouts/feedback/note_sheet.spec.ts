import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { FEEDBACK_TEXT_MAX } from '@monkiroots/shared'
import { FakeTreeServer, fakeVisitor } from '../../../testing/fake-tree-server'
import { leaveInside, visitInside } from '../../../testing/inviting-visit'
import { spokenText } from '../../../testing/spoken-text'
import { TreeGate } from '../../core/tree/tree_gate'
import { FeedbackNotes } from '../../core/visitor/feedback_notes'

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
    ['offline', null, 'No hay conexión.'],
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
        '¿Algo no cuadra? Tienes un aviso sin mandar. Toca aquí para seguir.'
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
      await says('note.offer', /Tienes un aviso sin mandar/)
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
