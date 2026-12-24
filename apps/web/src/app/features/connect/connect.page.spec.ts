import { TestBed } from '@angular/core/testing'
import { provideRouter, withComponentInputBinding } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import type { AssistantRequest } from '@monkiroots/shared'
import { i18nTesting } from '../../../testing/i18n-testing'
import { spokenText } from '../../../testing/spoken-text'
import { appRoutes } from '../../app.routes'
import { LEAVE_APP } from '../../core/navigation/leave_app'

const KNOWN: AssistantRequest = {
  ...{ trust: 'known', name: 'Quimbo', host: 'chat.example.com' },
  ...{ expiresAt: '2026-12-24T00:15:00.000Z', trees: [] },
}
const GLIM = { slug: 'glim', name: 'Familia Glimworth' }
const BACK = 'https://chat.example.com/back?code=x'

type Answer = [status: number, body: unknown, headers?: HeadersInit]

describe('ConnectPage', () => {
  const leave = vi.fn()
  let sent: { route: string; body: unknown }[]

  async function visit(
    request: Answer | AssistantRequest = KNOWN,
    decision: Answer = [200, { redirectUrl: BACK }],
    url = '/connect?request=mr_rq_x'
  ) {
    const respond = ([status, body, headers]: Answer) =>
      new Response(JSON.stringify(body), { status, headers })
    sent = []
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (init?.method !== 'POST') return respond(Array.isArray(request) ? request : [200, request])
      const route = String(input).replace('/api/v1/oauth/requests/', '')
      sent.push({ route, body: JSON.parse(String(init.body)) })
      return respond(decision)
    })
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [
        provideRouter(appRoutes(false), withComponentInputBinding()),
        { provide: LEAVE_APP, useValue: leave },
      ],
    })
    const harness = await RouterTestingHarness.create()
    const host = harness.fixture.nativeElement as HTMLElement
    document.body.append(host)
    await harness.navigateByUrl(url)
    await harness.fixture.whenStable()
    const id = <T extends HTMLElement = HTMLElement>(name: string) =>
      host.querySelector<T>(`[data-testid="${name}"]`)
    const input = (name: string) => id(name)!.querySelector('input')!
    const type = (name: string, text: string) => {
      input(name).value = text
      input(name).dispatchEvent(new Event('input'))
    }
    const press = async (name: string) => {
      id(name)!.click()
      await harness.fixture.whenStable()
    }
    return { host, id, input, type, press }
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => {
    vi.restoreAllMocks()
    leave.mockReset()
    document.body.replaceChildren()
  })

  it('test_it_says_who_asks_what_it_reads_and_where_that_goes', async () => {
    const { host, id } = await visit()

    expect(spokenText(id('connect.who')!)).toBe('Quimbo quiere leer un árbol.')
    expect(id('connect.host')!.textContent).toContain('chat.example.com')
    expect(id('connect.warning')).toBeNull()
    expect(host.textContent).toContain('Continúa solo si tú lo empezaste.')
    expect(id('connect.reads')!.textContent).toContain('no puede cambiar ni borrar nada')
    expect(id('connect.provider')!.textContent).toContain('sale de este servidor')
    expect(sent).toEqual([])
  })

  it('test_an_unknown_client_gets_a_warning_and_not_the_name_it_gives', async () => {
    const { host, id } = await visit({ ...KNOWN, trust: 'unknown', name: 'Mirla' })

    expect(id('connect.who')!.textContent).toContain('chat.example.com')
    expect(id('connect.warning')!.textContent).toContain('no lo permitas')
    expect(host.textContent).not.toContain('Mirla')
  })

  it('test_a_tree_is_typed_with_its_passphrase', async () => {
    const { type, press, input } = await visit()
    expect(input('connect.passphrase').type).toBe('password')
    type('connect.address', 'https://trees.example.com/t/Glim')
    type('connect.passphrase', 'río manso')

    await press('connect.allow')

    expect(sent).toEqual([
      { route: 'mr_rq_x/approve', body: { tree: 'glim', passphrase: 'río manso' } },
    ])
    expect(leave).toHaveBeenCalledExactlyOnceWith(BACK)
  })

  it('test_nothing_is_sent_while_something_is_missing', async () => {
    const { type, press, input } = await visit()

    await press('connect.allow')
    expect(document.activeElement).toBe(input('connect.address'))
    type('connect.address', 'glim')
    await press('connect.allow')

    expect(document.activeElement).toBe(input('connect.passphrase'))
    expect(sent).toEqual([])
  })

  it('test_a_tree_open_in_this_browser_needs_no_passphrase', async () => {
    const { id, press } = await visit({ ...KNOWN, trees: [GLIM] })
    expect(id('connect.tree')!.getAttribute('aria-pressed')).toBe('true')
    expect(id('connect.passphrase')).toBeNull()

    await press('connect.allow')

    expect(sent).toEqual([{ route: 'mr_rq_x/approve', body: { tree: 'glim' } }])
  })

  it('test_another_tree_can_be_typed_instead', async () => {
    const { id, press } = await visit({ ...KNOWN, trees: [GLIM] })

    await press('connect.otherTree')

    expect(id('connect.tree')!.getAttribute('aria-pressed')).toBe('false')
    expect(id('connect.passphrase')).not.toBeNull()
  })

  it.each<[string, Answer, string]>([
    ['a refusal', [404, { code: 'E_TREE_NOT_FOUND' }], 'No pudimos conectar ese árbol.'],
    ['too many attempts', [429, {}, { 'Retry-After': '60' }], 'Espera 60 segundos'],
    ['a broken server', [500, {}], 'No se conectó nada.'],
  ])('test_%s_is_said_and_can_be_tried_again', async (_, decision, text) => {
    const { id, press } = await visit({ ...KNOWN, trees: [GLIM] }, decision)

    await press('connect.allow')

    expect(id('connect.problem')!.textContent).toContain(text)
    expect(leave).not.toHaveBeenCalled()
    await press('connect.allow')
    expect(sent).toHaveLength(2)
  })

  it('test_saying_no_goes_back_to_the_assistant_too', async () => {
    const { press } = await visit()

    await press('connect.deny')

    expect(sent).toEqual([{ route: 'mr_rq_x/deny', body: {} }])
    expect(leave).toHaveBeenCalledExactlyOnceWith(BACK)
  })

  it('test_a_request_that_is_gone_says_to_start_again', async () => {
    const gone: Answer = [404, { code: 'E_REQUEST_NOT_FOUND' }]
    const first = await visit(gone)
    expect(first.id('connect.gone')).not.toBeNull()

    TestBed.resetTestingModule()
    const without = await visit(KNOWN, undefined, '/connect')
    expect(without.id('connect.gone')).not.toBeNull()

    TestBed.resetTestingModule()
    const late = await visit({ ...KNOWN, trees: [GLIM] }, gone)
    await late.press('connect.allow')
    expect(late.id('connect.gone')).not.toBeNull()
  })

  it('test_a_request_that_could_not_be_read_can_be_asked_for_again', async () => {
    const { id, press } = await visit([500, {}])
    expect(id('connect.failed')).not.toBeNull()

    await press('connect.retry')

    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
  })
})
