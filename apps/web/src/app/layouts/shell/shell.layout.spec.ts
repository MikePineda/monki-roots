import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import { SwUpdate } from '@angular/service-worker'
import { FakeSwUpdate } from '../../../testing/fake-sw-update'
import { i18nTesting } from '../../../testing/i18n-testing'
import { NewBuild } from '../../core/app_update/new_build'
import ShellLayout from './shell.layout'

describe('ShellLayout', () => {
  beforeEach(() => {
    localStorage.clear()
    TestBed.configureTestingModule({ imports: [i18nTesting()], providers: [provideRouter([])] })
  })

  afterEach(() => document.documentElement.removeAttribute('data-theme'))

  async function render() {
    const fixture = TestBed.createComponent(ShellLayout)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const button = (id: string) =>
      host.querySelector<HTMLButtonElement>(`[data-testid="shell.${id}"]`)!
    return { fixture, host, button }
  }

  it('test_shell_shows_the_app_name', async () => {
    const { host } = await render()

    expect(host.querySelector('h1')?.textContent).toBe('monki-roots')
  })

  it('test_theme_toggle_marks_and_applies_the_chosen_theme', async () => {
    const { fixture, button } = await render()
    expect(button('theme.system').getAttribute('aria-pressed')).toBe('true')

    button('theme.dark').click()
    await fixture.whenStable()

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
    expect(button('theme.dark').getAttribute('aria-pressed')).toBe('true')
    expect(button('theme.system').getAttribute('aria-pressed')).toBe('false')
  })

  it('test_a_broken_copy_of_the_app_is_told_outside_a_tree_too', async () => {
    const worker = new FakeSwUpdate()
    TestBed.overrideProvider(SwUpdate, { useValue: worker })
    TestBed.inject(NewBuild).watch()
    const { fixture, host } = await render()
    worker.breakDown()
    await fixture.whenStable()

    expect(host.querySelector('[data-testid="newBuild.notice"]')?.textContent).toContain(
      'A esta copia de la app le faltan partes.'
    )
  })

  it('test_language_toggle_changes_the_copy', async () => {
    const { fixture, host, button } = await render()
    const label = () =>
      host.querySelector('[data-testid="shell.theme"]')?.getAttribute('aria-label')
    expect(label()).toBe('Tema')

    button('language.en').click()
    await fixture.whenStable()

    expect(label()).toBe('Theme')
  })
})
