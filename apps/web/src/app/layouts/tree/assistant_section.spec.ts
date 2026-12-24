import { TestBed } from '@angular/core/testing'
import { i18nTesting } from '../../../testing/i18n-testing'
import { DeviceSharing } from '../../core/sharing/device_sharing'
import { AssistantSection } from './assistant_section'

const ADDRESS = 'https://trees.example.com/mcp'

describe('AssistantSection', () => {
  async function render(copied: boolean) {
    const copy = vi.fn(async () => copied)
    TestBed.configureTestingModule({
      imports: [i18nTesting()],
      providers: [{ provide: DeviceSharing, useValue: { copy } }],
    })
    const fixture = TestBed.createComponent(AssistantSection)
    fixture.componentRef.setInput('address', ADDRESS)
    await fixture.whenStable()
    const host = fixture.nativeElement as HTMLElement
    const button = host.querySelector<HTMLButtonElement>('[data-testid="assistant.copy"]')!
    button.click()
    await fixture.whenStable()
    return { host, button, copy }
  }

  it('test_the_address_is_shown_with_the_steps_and_copied', async () => {
    const { host, button, copy } = await render(true)

    expect(host.querySelector('[data-testid="assistant.address"]')!.textContent).toBe(ADDRESS)
    expect(host.querySelectorAll('li')).toHaveLength(3)
    expect(copy).toHaveBeenCalledExactlyOnceWith(ADDRESS)
    expect(button.textContent.trim()).toBe('Copiada')
  })

  it('test_a_browser_that_does_not_copy_says_so', async () => {
    const { host, button } = await render(false)

    expect(button.textContent.trim()).toBe('Copiar la dirección')
    expect(host.textContent).toContain('No se pudo copiar.')
  })
})
