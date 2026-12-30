import { TestBed } from '@angular/core/testing'
import { Router } from '@angular/router'
import { ENTRY, openLink, visitedServer } from '../../../testing/entry-visit'
import { leaveInside } from '../../../testing/inviting-visit'
import { fictionalSnapshot } from '../../../testing/fictional-family'
import { answeredQuestions } from '../../../testing/settled-tree'
import { spokenText } from '../../../testing/spoken-text'
import { notAFirstVisit, rememberViewer } from '../../../testing/who-is-asked'
import es from '../../../../public/i18n/es.json'
import { smallTree } from '@monkiroots/shared/testing'
import { tourStorageKey } from '../../core/tour/tour_memory'
import { TreeStore } from '../../core/tree/tree.store'

describe('coming in by a link', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(leaveInside)

  const redeemed = (requests: string[]) => requests.filter((one) => one.endsWith('/redeem')).length

  describe('the welcome', () => {
    it('test_reading_the_link_sends_nothing_and_shows_only_the_name_of_the_tree', async () => {
      const { appears, says, server, host } = await openLink()
      await says('entry.welcome', /Este es el árbol/)
      const welcome = spokenText(await appears('entry.welcome'))

      expect(welcome).toContain('Este es el árbol de tu familia')
      expect(welcome).toContain('Puede tener errores')
      expect(welcome).toContain('No lo pases a nadie más')
      expect(welcome).toMatch(/le llegan a quien cuida el árbol\. /)
      expect(welcome).not.toMatch(/agregue/)
      expect(host.textContent).toContain('Familia Glimworth')
      expect(host.textContent).not.toMatch(/Zelpha|Krellan|Quorina/)
      expect(server.requests.every((one) => one.startsWith('GET'))).toBe(true)
      expect(document.title).toBe('Familia Glimworth')
    })

    it('test_the_button_is_the_one_way_in_and_uses_the_link_once', async () => {
      const { press, appears, find, server, hasLinkInAddress, url } = await openLink()
      let open = () => undefined as void
      server.holdEntry = new Promise<void>((resolve) => (open = resolve))
      await appears('entry.enter')

      find('entry.enter')!.click()
      await vi.waitFor(() => expect(find('entry.enter')!.getAttribute('aria-busy')).toBe('true'))
      find('entry.enter')!.click()
      open()
      await appears('entry.side')

      expect(redeemed(server.requests)).toBe(1)
      expect(hasLinkInAddress()).toBe(false)
      expect(url()).toBe(`${ENTRY}?step=side`)
      await press('entry.side.both')
      expect(hasLinkInAddress()).toBe(false)
    })

    it.each([
      ['no connection', { status: 0 }, /No hay conexión/],
      ['a server that fails', { status: 500, code: 'E_FAILED' }, /No pudimos entrar/],
      [
        'too many tries',
        { status: 429, code: 'E_TOO_MANY_REQUESTS', retryAfter: 30 },
        /30 segundos/,
      ],
    ])(
      'test_a_try_that_failed_says_why_and_the_button_tries_again: %s',
      async (_, refused, why) => {
        const { press, says, server, appears } = await openLink()
        await appears('entry.enter')
        if ('code' in refused) server.entryLink = refused as { status: number; code: string }
        else server.online = false

        await press('entry.enter')
        await says('entry.problem', why)
        server.entryLink = 'open'
        server.online = true
        await press('entry.enter')

        await appears('entry.side')
      }
    )

    it('test_the_other_language_is_one_press_away_by_its_own_name', async () => {
      const { press, says } = await openLink()
      await says('entry.language', 'English')
      await press('entry.language')

      await says('entry.title', 'This is your family’s tree')
      await says('entry.language', 'Español')
    })
  })

  it('test_a_link_that_opens_nothing_says_what_to_do_and_gives_no_reason', async () => {
    const server = visitedServer()
    server.entryLink = 'closed'
    const { press, appears, host } = await openLink({ server })
    await press('entry.enter')
    const closed = spokenText(await appears('entry.closed'))

    expect(closed).toContain('Este enlace ya no abre el árbol')
    expect(closed).toContain('Pídele uno nuevo a quien te lo mandó')
    expect(closed).not.toMatch(/venci|retir|canc|expir/i)
    expect(host.querySelector('input')).toBeNull()
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe('H1'))
  })

  it('test_the_address_without_a_link_asks_to_open_it_again_and_sends_nothing', async () => {
    const { says, server } = await openLink({ address: ENTRY })

    await says('entry.again', /abre tu enlace/)
    expect(redeemed(server.requests)).toBe(0)
  })

  it('test_whoever_keeps_the_tree_has_a_quiet_way_from_there_to_its_door_and_back', async () => {
    const server = visitedServer()
    server.unlocked = true
    rememberViewer('uncle')
    const { press, says, appears, url, back } = await openLink({ server, address: '/t/glim/tu' })
    await press('you.close')
    await says('entry.keeper', 'Yo cuido este árbol')
    await press('entry.keeper')
    await appears('unlock.form')
    expect(url()).toBe('/t/glim')
    await back()

    await appears('entry.again')
  })

  describe('somebody who is inside already', () => {
    const inside = (keeper = false) => {
      const server = visitedServer()
      server.unlocked = true
      server.keeper = keeper
      return server
    }

    it('test_whoever_said_who_they_are_goes_on_to_the_tree_and_spends_no_link', async () => {
      rememberViewer('aunt')
      const { appears, server, url, hasLinkInAddress } = await openLink({ server: inside() })
      await appears('topLine')

      expect(url()).toBe('/t/glim')
      expect(hasLinkInAddress()).toBe(false)
      expect(redeemed(server.requests)).toBe(0)
      expect(server.saidAnswers).toEqual([])
    })

    it('test_a_guest_who_never_said_it_is_asked_without_using_the_link', async () => {
      const { appears, server, hasLinkInAddress } = await openLink({ server: inside() })
      await appears('entry.side')

      await vi.waitFor(() => expect(hasLinkInAddress()).toBe(false))
      expect(redeemed(server.requests)).toBe(0)
    })

    it('test_whoever_keeps_the_tree_goes_on_to_it_and_has_the_question_they_always_had', async () => {
      const { appears, url } = await openLink({ server: inside(true) })
      await appears('who.notNow')

      expect(url()).toBe('/t/glim')
    })

    it.each(['?you=uncle', '?ancestor=wobPa&through=f', '/lugares?ancestor=wobPa&generations=2'])(
      'test_an_old_link_asks_a_guest_these_questions_and_never_its_own: %s',
      async (old) => {
        const { appears, find, url } = await openLink({
          server: inside(),
          address: `/t/glim${old}`,
        })
        await appears('entry.side')

        expect(find('invited.yes')).toBeNull()
        expect(url()).toBe(`${ENTRY}?step=side`)
      }
    )

    it('test_an_old_link_changes_nothing_for_a_guest_who_said_who_they_are', async () => {
      rememberViewer('aunt')
      const { appears, find, url, server } = await openLink({
        server: inside(),
        address: '/t/glim?you=uncle',
      })
      await appears('topLine')
      await vi.waitFor(() => expect(url()).toBe('/t/glim'))

      expect(find('invited.yes')).toBeNull()
      expect(server.saidAnswers).toEqual([])
      expect(TestBed.inject(TreeStore).viewer()).toBe('aunt')
    })

    it('test_a_guest_who_has_not_said_who_they_are_is_led_here_from_any_page', async () => {
      const { appears, find } = await openLink({ server: inside(), address: '/t/glim/lugares' })
      await appears('entry.side')

      expect(find('who.notNow')).toBeNull()
    })
  })

  describe('the questions', () => {
    it('test_the_sides_are_their_surnames_and_the_couple_above_each', async () => {
      const { press, says, title } = await openLink()
      await press('entry.enter')

      await says('entry.side.paternal', /Los Glimworth Íñigo y Brisella Papás de Krellan$/)
      await says('entry.side.maternal', /Los Ñandrél Yortu y Fenna Papás de Quorina$/)
      await vi.waitFor(() => expect(document.activeElement).toBe(title()))
    })

    it('test_a_namesake_is_told_by_their_parents_and_confirmed_before_it_counts', async () => {
      const { comeIn, type, says, press, all, server, find } = await openLink()
      await comeIn('paternal')
      await type('entry.name.field', 'Tavrik Glimworth Skrindle')
      await says('entry.name.you', '¿Eres tú?')
      const candidates = all('entry.name.candidate').map(spokenText)

      expect(candidates).toHaveLength(2)
      expect(candidates[0]).toContain('Papás: Íñigo Glimworth Tarnablix y Brisella Skrindle')
      expect(candidates[1]).toContain('Papás: Dorvan Glimworth y Ysolde Skrindle')
      expect(candidates.join(' ')).not.toMatch(/\d{4}/)
      await press('entry.name.candidate')
      await says('entry.title', '¿Eres tú?')
      expect(server.saidAnswers).toEqual([])
      expect(find('entry.result')).toBeNull()
      await press('entry.confirm.yes')

      await says('entry.title', /Listo, Tavrik\. Así te ve el árbol/)
      await says('entry.result.outcome', 'Ya le avisamos a quien cuida el árbol.')
      expect(server.saidAnswers).toEqual([
        {
          ...{ name: 'Tavrik Glimworth Skrindle', side: 'paternal' },
          identity: { kind: 'person', personId: 'uncle' },
        },
      ])
    })

    it('test_no_and_back_return_to_the_name_with_what_was_typed', async () => {
      const { comeIn, type, press, appears, back, find } = await openLink()
      const typed = () =>
        find('entry.name.field')?.querySelector<HTMLInputElement>('input')?.value ?? null
      await comeIn()
      await type('entry.name.field', 'Tavrik Glimworth Skrindle')
      await press('entry.name.candidate')
      await press('entry.confirm.no')
      await appears('entry.name')
      expect(typed()).toBe('Tavrik Glimworth Skrindle')

      await press('entry.name.candidate', 1)
      await appears('entry.confirm')
      await back()
      await appears('entry.name.candidate')
      expect(typed()).toBe('Tavrik Glimworth Skrindle')
      await back()
      await appears('entry.side')
      expect(find('entry.back')).toBeNull()
    })

    it('test_the_child_of_a_couple_says_it_in_one_press_and_a_yes', async () => {
      const { comeIn, type, says, press, server, appears, find } = await openLink()
      await comeIn()
      await type('entry.name.field', 'Pim de la Morplington Wobble de Thorn')
      await says('entry.name.couples', '¿Eres hijo o hija de ellos?')
      await press('entry.name.parents')
      await says('entry.title', '¿Ellos son tus papás?')
      await press('entry.confirm.yes')
      await says('entry.title', 'Listo. Así te ve el árbol')

      expect(server.saidAnswers.at(-1)?.identity).toEqual({
        ...{ kind: 'descendant', ancestor: 'wobPa', through: 'f', partner: 'wobMa' },
      })
      const album = await appears('entry.result.album')
      expect(album.querySelector('a')).toBeNull()
      expect(find('entry.result.oneSide')).toBeNull()
    })

    it.each(['the browser', '"Corregir"'])(
      'test_somebody_pressed_as_themselves_may_be_their_father_after_all: back with %s',
      async (way) => {
        const { comeIn, type, press, back, all, find } = await openLink()
        const suggested = () => [
          ...all('entry.name.parents').map(spokenText),
          find('entry.name.father') === null ? '' : 'father',
        ]
        await comeIn()
        await type('entry.name.field', 'Tavrik Glimworth')
        await answeredQuestions()
        await vi.waitFor(() => expect(find('entry.name.candidate')).not.toBeNull())
        await vi.waitFor(() => expect(suggested().join()).toContain('Tavrik Glimworth Skrindle'))
        const before = suggested()
        await press('entry.name.candidate')
        if (way === 'the browser') await back()
        else {
          await press('entry.confirm.yes')
          await press('entry.result.correct')
        }
        await vi.waitFor(() => expect(find('entry.name.candidate')).not.toBeNull())
        await answeredQuestions()

        await vi.waitFor(() => expect(suggested()).toEqual(before))
      }
    )

    it('test_a_name_that_only_was_typed_is_no_greeting', async () => {
      const { comeIn, type, says, press } = await openLink()
      await comeIn()
      await type('entry.name.field', 'Quibble Xandor')
      await press('entry.name.notHere')
      await press('entry.people.nobody')
      await press('entry.words.next')

      await says('entry.title', 'Listo. Ya puedes entrar')
    })

    it('test_the_field_goes_to_the_top_once_so_that_no_keyboard_covers_the_answers', async () => {
      const { comeIn, type, appears, find, broughtInSight } = await openLink()
      await comeIn()
      await type('entry.name.field', 'Tavrik Glimworth')
      await appears('entry.name.candidate')
      await type('entry.name.field', 'Tavrik Glimworth Skrindle')
      await answeredQuestions()

      expect(broughtInSight).toEqual([find('entry.name.field')])
    })

    it('test_a_reload_in_the_middle_asks_from_the_first_question', async () => {
      const server = visitedServer()
      server.unlocked = true
      const { appears, url } = await openLink({ server, address: `${ENTRY}?step=confirm` })
      await appears('entry.side')

      await vi.waitFor(() => expect(url()).toBe(`${ENTRY}?step=side`))
    })

    it('test_nobody_is_found_without_blame_and_there_is_another_way', async () => {
      const { comeIn, type, appears, find } = await openLink()
      await comeIn()
      expect(find('entry.name.notHere')).toBeNull()
      await type('entry.name.field', 'Xandor Quibble')
      await appears('entry.name.none')

      expect(find('entry.name.notHere')).not.toBeNull()
    })
  })

  describe('"I can’t find myself"', () => {
    async function lookFor(name: string) {
      const visit = await openLink()
      await visit.comeIn()
      await visit.type('entry.name.field', 'Xandor Quibble')
      await visit.press('entry.name.notHere')
      await visit.type('entry.people.field', name)
      await vi.waitFor(() => expect(visit.all('entry.people.one')).toHaveLength(1))
      await answeredQuestions()
      return visit
    }

    it('test_a_grandchild_says_through_whom_and_with_whom', async () => {
      const { press, says, server } = await lookFor('Fenna')
      await press('entry.people.one')
      await says('entry.title', '¿Qué es Fenna Vexlantis de ti?')
      await press('entry.kinship.grandmother')
      await says('entry.title', '¿Por qué lado es tu abuela?')
      await press('entry.through.fm')
      await says('entry.title', '¿Quién es tu abuelo?')
      await press('entry.partner.one')
      await says('entry.title', /Listo/)

      expect(server.saidAnswers.at(-1)?.identity).toEqual({
        ...{ kind: 'descendant', ancestor: 'mumsMum', through: 'fm', partner: 'mumsDad' },
      })
      await says('entry.result.oneSide', /el de tu mamá, no está aquí/)
    })

    it('test_another_relation_is_told_in_their_words_which_are_shown_as_theirs', async () => {
      const { press, says, server, type, find } = await lookFor('Fenna')
      await press('entry.people.one')
      await press('entry.kinship.other')
      await says('entry.title', '¿Qué eres de Fenna Vexlantis?')
      expect(find('entry.words.next')!.hasAttribute('disabled')).toBe(true)
      await type('entry.words.field', 'Soy su ahijado')
      await press('entry.words.next')
      await says('entry.title', /Ya puedes entrar/)

      expect(server.saidAnswers.at(-1)).toEqual({
        ...{ name: 'Xandor Quibble', side: 'unknown' },
        identity: { kind: 'other', personId: 'mumsMum', note: 'Soy su ahijado' },
      })
      expect(find('entry.result.words')!.querySelector('blockquote')?.textContent).toContain(
        'Soy su ahijado'
      )
      expect(find('entry.result.album')).toBeNull()
    })

    it('test_another_relation_draws_the_tree_from_the_person_they_chose_and_says_why', async () => {
      const { press, says, server, type, find } = await lookFor('Ombria')
      await press('entry.people.one')
      await press('entry.kinship.other')
      await type('entry.words.field', 'Soy su ahijado')
      await press('entry.words.next')
      await says('entry.title', /Ya puedes entrar/)

      await says(
        'entry.result.drawn',
        'El árbol se dibuja desde Ombria Lucía Ñandrél Vexlantis, a quien escogiste.'
      )
      expect(server.saidAnswers.at(-1)?.identity).toEqual({
        ...{ kind: 'other', personId: 'aunt', note: 'Soy su ahijado' },
      })
      const store = TestBed.inject(TreeStore)
      expect([store.viewer(), store.whoLooks()]).toEqual(['aunt', 'watching'])
      expect(find('entry.title')!.textContent).not.toContain('Ombria')
    })

    it('test_a_person_without_known_parents_leaves_the_root_and_it_is_said_why', async () => {
      const { press, says, type } = await lookFor('Fenna')
      await press('entry.people.one')
      await press('entry.kinship.other')
      await type('entry.words.field', 'Soy su ahijado')
      await press('entry.words.next')

      await says(
        'entry.result.drawn',
        'No conocemos a los papás de Fenna Vexlantis. Por eso el árbol se dibuja desde Zelpha Glimworth Ñandrél.'
      )
    })

    it('test_whoever_knows_nobody_ends_with_an_answer_too_with_words_or_without', async () => {
      const { press, says, server } = await lookFor('Fenna')
      await press('entry.people.nobody')
      await says('entry.title', 'Cuéntale a quien cuida el árbol quién eres')
      await press('entry.words.next')
      await says('entry.title', /Ya puedes entrar/)

      expect(server.saidAnswers.at(-1)?.identity).toEqual({
        ...{ kind: 'other', personId: null, note: null },
      })
    })

    it('test_somebody_alive_can_be_themselves_after_all_and_nobody_dead_can', async () => {
      const { press, server, says, find, back, type, all } = await lookFor('Yortu')
      await press('entry.people.one')
      await says('entry.title', /Yortu/)
      expect(find('entry.kinship.me')).toBeNull()
      await back()
      await type('entry.people.field', 'Ombria')
      await vi.waitFor(() => expect(spokenText(all('entry.people.one')[0])).toContain('Ombria'))
      await press('entry.people.one')
      await press('entry.kinship.me')
      await says('entry.title', /Listo, Ombria/)

      expect(server.saidAnswers.at(-1)?.identity).toEqual({ kind: 'person', personId: 'aunt' })
    })
  })

  describe('the end', () => {
    async function finish(server = visitedServer()) {
      const visit = await openLink({ server })
      await visit.comeIn()
      await visit.type('entry.name.field', 'Ombria Lucía Ñandrél Vexlantis')
      await visit.press('entry.name.candidate')
      return visit
    }

    it('test_without_a_connection_the_answer_waits_and_they_come_in', async () => {
      const { server, press, says, appears } = await finish()
      server.online = false
      await press('entry.confirm.yes')
      await says('entry.result.outcome', /No hay conexión\. Tu respuesta está guardada/)
      await press('entry.result.enter')

      await appears('topLine')
    })

    it('test_a_refused_answer_is_said_and_can_be_corrected', async () => {
      const { server, press, says, appears } = await finish()
      server.refusedInbox = { status: 422, code: 'E_VALIDATION' }
      await press('entry.confirm.yes')
      await says('entry.result.outcome', /no le llegó a quien cuida el árbol/)
      await press('entry.result.correct')

      await appears('entry.name')
    })

    it('test_the_tree_takes_the_place_of_the_whole_visit_in_the_history', async () => {
      const { press, appears, url, find } = await finish()
      await press('entry.confirm.yes')
      await press('entry.result.enter')
      await appears('topLine')

      expect(url()).toBe('/t/glim')
      expect(find('entry.side')).toBeNull()
    })

    it.each(['fails', 'is refused'])(
      'test_a_tree_that_did_not_open_is_said_beside_the_button_which_tries_again: %s',
      async (how) => {
        const { press, says, appears, url } = await finish()
        await press('entry.confirm.yes')
        await appears('entry.result.enter')
        const router = TestBed.inject(Router)
        const real = router.navigateByUrl.bind(router)
        const spy = vi
          .spyOn(router, 'navigateByUrl')
          .mockImplementation((to, extras) =>
            to !== '/t/glim'
              ? real(to, extras)
              : how === 'fails'
                ? Promise.reject(new Error('Loading chunk failed'))
                : Promise.resolve(false)
          )
        await press('entry.result.enter')
        await says('entry.result.notOpened', /No pudimos abrir el árbol\. Revisa tu conexión/)
        expect(url()).toBe(`${ENTRY}?step=result`)
        spy.mockRestore()
        await press('entry.result.enter')

        await appears('topLine')
      }
    )

    const isTourOver = () => localStorage.getItem(tourStorageKey('glim'))
    /** The titles of the steps, from the first to the last, whose button ends the tour. */
    const walkTour = async ({ press, dialog }: Awaited<ReturnType<typeof finish>>) => {
      const steps: string[] = []
      for (let last = ''; dialog() !== null && steps.length < 9;) {
        await vi.waitFor(() => expect(spokenText(dialog()!)).not.toBe(last))
        steps.push((last = spokenText(dialog()!)))
        await press('tour.next')
        if (last.includes(es.tour.done)) break
      }
      return steps
    }

    it('test_the_result_offers_the_tour_which_begins_over_the_first_page', async () => {
      const visit = await finish()
      const { press, says, appears, find, dialog, url } = visit
      await press('entry.confirm.yes')
      await says('entry.result.tour', 'Ver el recorrido (1 minuto)')
      await says('entry.result.enter', 'Entrar sin recorrido')
      expect(isTourOver()).toBeNull()
      await press('entry.result.tour')
      await vi.waitFor(() => expect(dialog()).not.toBeNull())

      const steps = await walkTour(visit)
      expect(steps).toHaveLength(5)
      expect(steps[0]).toContain(es.tour.album.title.yours)
      await vi.waitFor(() => expect(url()).toBe('/t/glim'))
      await appears('cover.fact')
      expect(find('tour.offer')).toBeNull()
    })

    it('test_going_in_without_the_tour_answers_it_too', async () => {
      const { press, appears, find, dialog } = await finish()
      await press('entry.confirm.yes')
      await press('entry.result.enter')
      await appears('cover.fact')

      await vi.waitFor(() => expect(isTourOver()).toBe('over'))
      expect(find('tour.offer')).toBeNull()
      expect(dialog()).toBeNull()
    })

    it('test_back_in_the_tour_leaves_them_in_the_tree_and_not_in_the_questions', async () => {
      const { press, back, dialog, url, appears, find } = await finish()
      await press('entry.confirm.yes')
      await press('entry.result.tour')
      await vi.waitFor(() => expect(dialog()).not.toBeNull())
      await press('tour.next')
      await back()

      await vi.waitFor(() => expect(dialog()).toBeNull())
      expect(url()).toBe('/t/glim')
      await appears('cover.fact')
      expect(find('entry.result')).toBeNull()
      expect(find('tour.offer')).toBeNull()
    })

    it('test_a_tree_that_did_not_open_starts_no_tour_and_remembers_none', async () => {
      const { press, appears, dialog } = await finish()
      await press('entry.confirm.yes')
      await appears('entry.result.tour')
      const router = TestBed.inject(Router)
      const real = router.navigateByUrl.bind(router)
      const spy = vi
        .spyOn(router, 'navigateByUrl')
        .mockImplementation((to, extras) =>
          to === '/t/glim' ? Promise.resolve(false) : real(to, extras)
        )
      for (const way of ['entry.result.tour', 'entry.result.enter']) {
        await press(way)
        await appears('entry.result.notOpened')
        expect(dialog()).toBeNull()
        expect(isTourOver()).toBeNull()
      }
      spy.mockRestore()
      await press('entry.result.tour')

      await vi.waitFor(() => expect(dialog()).not.toBeNull())
    })

    it('test_correcting_with_the_tour_offered_answers_nothing_about_it', async () => {
      const { press, appears, dialog } = await finish()
      await press('entry.confirm.yes')
      await appears('entry.result.tour')
      await press('entry.result.correct')
      await press('entry.name.candidate')
      expect(isTourOver()).toBeNull()
      await press('entry.confirm.yes')
      await press('entry.result.tour')

      await vi.waitFor(() => expect(dialog()).not.toBeNull())
    })

    it('test_whoever_answered_about_the_tour_before_just_goes_in', async () => {
      localStorage.setItem(tourStorageKey('glim'), 'over')
      rememberViewer('aunt')
      const server = visitedServer()
      server.unlocked = true
      const address = `${ENTRY}?step=side`
      const { press, says, find, type } = await openLink({ server, address })
      await press('entry.side.unknown')
      await type('entry.name.field', 'Ombria Lucía Ñandrél Vexlantis')
      await press('entry.name.candidate')
      await press('entry.confirm.yes')

      await says('entry.result.enter', 'Entrar')
      expect(find('entry.result.tour')).toBeNull()
    })

    it('test_a_guest_with_one_side_is_told_of_their_family_and_of_the_dashed_circles', async () => {
      const visit = await openLink()
      const { press, type, comeIn, dialog } = visit
      await comeIn()
      await type('entry.name.field', 'Xandor Quibble')
      await press('entry.name.notHere')
      await type('entry.people.field', 'Fenna')
      await visit.says('entry.people.one', /Fenna/)
      await press('entry.people.one')
      await press('entry.kinship.grandmother')
      await press('entry.through.fm')
      await press('entry.partner.one')
      await press('entry.result.tour')
      await vi.waitFor(() => expect(dialog()).not.toBeNull())

      const [album] = await walkTour(visit)
      expect(album).toContain(es.tour.album.some)
      expect(album).toContain(es.tour.album.dashed)
      expect(album).not.toContain(es.tour.album.you)
    })

    it.each([
      ['nobody over the root', false, 4],
      ['a family over the root', true, 5],
    ])(
      'test_a_guest_who_is_not_in_the_tree_hears_of_whom_it_is_drawn_from: %s',
      async (_, hasFamily, count) => {
        const server = visitedServer()
        if (!hasFamily) {
          const alone = smallTree({ root: { givenName: 'Zelpha', surname: 'Glimworth' } })
          server.snapshot = fictionalSnapshot(alone)
        }
        const visit = await openLink({ server })
        const { press, type, comeIn, dialog } = visit
        // A tree without sides asks the name first.
        if (hasFamily) await comeIn()
        else await press('entry.enter')
        await type('entry.name.field', 'Xandor Quibble')
        await press('entry.name.notHere')
        await press('entry.people.nobody')
        await press('entry.words.next')
        await press('entry.result.tour')
        await vi.waitFor(() => expect(dialog()).not.toBeNull())

        const steps = await walkTour(visit)
        expect(steps).toHaveLength(count)
        expect(steps[0]).toContain('Abajo está Zelpha')
        expect(steps[0].includes('Arriba todavía no hay nadie')).toBe(!hasFamily)
        expect(steps[0]).not.toContain('Abajo estás tú')
        expect(steps.at(-1)).toContain(es.tour.you.change)
      }
    )

    it('test_somebody_who_has_nothing_to_answer_can_try_again_too', async () => {
      rememberViewer('aunt')
      const server = visitedServer()
      server.unlocked = true
      const real = Router.prototype.navigateByUrl
      const spy = vi.spyOn(Router.prototype, 'navigateByUrl').mockImplementation(function (
        this: Router,
        to,
        extras
      ) {
        return to === '/t/glim' ? Promise.resolve(false) : real.call(this, to, extras)
      })
      const { press, appears } = await openLink({ server })
      await appears('entry.notOpened')
      spy.mockRestore()
      await press('entry.notOpened.again')

      await appears('topLine')
    })

    it('test_a_correction_sends_the_new_answer_and_leads_back_without_one', async () => {
      const server = visitedServer()
      server.unlocked = true
      rememberViewer('aunt')
      const { press, appears, url } = await openLink({ server, address: `${ENTRY}?step=side` })
      await appears('entry.side')
      await press('entry.back')
      await appears('you.who')

      expect(url()).toBe('/t/glim/tu')
      expect(server.saidAnswers).toEqual([])
    })
  })

  it('test_a_device_that_only_looked_before_is_not_asked_again', async () => {
    notAFirstVisit()
    const server = visitedServer()
    server.unlocked = true
    const { appears, find } = await openLink({ server })
    await appears('topLine')

    expect(find('entry.side')).toBeNull()
  })
})
