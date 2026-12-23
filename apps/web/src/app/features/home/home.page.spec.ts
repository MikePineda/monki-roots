import { TestBed, type ComponentFixture } from '@angular/core/testing'
import type { HealthReport } from '@monkiroots/shared'
import { i18nTesting } from '../../../testing/i18n-testing'
import { HealthClient } from '../../core/health/health.client'
import HomePage from './home.page'

const REPORT: HealthReport = { status: 'ok', version: '1.2.3', sha: 'abc1234' }

describe('HomePage', () => {
  let read: ReturnType<typeof vi.fn<HealthClient['read']>>
  let fixture: ComponentFixture<HomePage>

  function render() {
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [{ provide: HealthClient, useValue: { read } }],
    })
    fixture = TestBed.createComponent(HomePage)
    fixture.detectChanges()
  }

  const find = (id: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="home.health.${id}"]`)

  it('test_home_shows_a_loading_state_while_the_server_answers', () => {
    read = vi.fn<HealthClient['read']>(() => new Promise(() => undefined))
    render()

    expect(find('loading')?.textContent).toContain('Consultando el servidor')
    expect(find('version')).toBeNull()
  })

  it('test_home_shows_the_api_version_and_sha', async () => {
    read = vi.fn<HealthClient['read']>().mockResolvedValue(REPORT)
    render()
    await fixture.whenStable()

    expect(find('version')?.textContent).toContain('Versión 1.2.3')
    expect(find('sha')?.textContent).toContain('abc1234')
    expect(find('loading')).toBeNull()
  })

  it('test_home_shows_an_error_and_recovers_on_retry', async () => {
    read = vi
      .fn<HealthClient['read']>()
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValueOnce(REPORT)
    render()
    await fixture.whenStable()
    expect(find('error')?.textContent).toContain('No se pudo leer')

    find('retry')?.click()
    await fixture.whenStable()

    expect(find('error')).toBeNull()
    expect(find('version')?.textContent).toContain('1.2.3')
  })
})
