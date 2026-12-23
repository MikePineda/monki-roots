import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { WayBack } from './way_back'

@Component({ selector: 'app-probe', template: '' })
class Probe {}

describe('WayBack', () => {
  async function start() {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: Probe }])],
    })
    const back = TestBed.inject(WayBack)
    const router = TestBed.inject(Router)
    router.initialNavigation()
    const settles = (url: string) => vi.waitFor(() => expect(router.url).toBe(url))
    return { back, router, settles }
  }

  it('test_back_returns_to_the_page_before', async () => {
    const { back, router, settles } = await start()
    await router.navigateByUrl('/a')
    await router.navigateByUrl('/b')
    await router.navigateByUrl('/b?x=1', { replaceUrl: true })
    back.go('/home')

    await settles('/a')
  })

  it('test_a_page_opened_from_a_link_goes_to_the_fallback', async () => {
    const { back, router, settles } = await start()
    await router.navigateByUrl('/a', { replaceUrl: true })
    await router.navigateByUrl('/a?x=1', { replaceUrl: true })
    back.go('/home')

    await settles('/home')
  })
})
