import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Router, provideRouter } from '@angular/router'
import { RtBottomNavComponent } from './bottom-nav.component'

@Component({ selector: 'app-blank', template: '' })
class Blank {}

describe('RtBottomNavComponent', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', pathMatch: 'full', component: Blank },
          { path: 'mapa', children: [{ path: '**', component: Blank }] },
        ]),
      ],
    })
    const fixture = TestBed.createComponent(RtBottomNavComponent)
    fixture.componentRef.setInput('label', 'Principal')
    fixture.componentRef.setInput('items', [
      { id: 'home', path: '/', label: 'Inicio', icon: 'house', exact: true },
      { id: 'places', path: '/mapa', label: 'Lugares', icon: 'map' },
    ])
    await TestBed.inject(Router).navigateByUrl(url)
    await fixture.whenStable()
    const nav = (fixture.nativeElement as HTMLElement).querySelector('nav')!
    return {
      host: fixture.nativeElement as HTMLElement,
      nav,
      links: [...nav.querySelectorAll('a')],
    }
  }
  const current = (links: Element[]) => links.map((link) => link.getAttribute('aria-current'))

  it('test_bottom_nav_is_a_named_landmark_with_words', async () => {
    const { nav, links } = await render('/')

    expect(nav.getAttribute('aria-label')).toBe('Principal')
    expect(links.map((link) => link.textContent?.trim())).toEqual(['Inicio', 'Lugares'])
  })

  it('test_bottom_nav_marks_only_the_current_destination', async () => {
    expect(current((await render('/')).links)).toEqual(['page', null])
  })

  it('test_bottom_nav_keeps_a_destination_current_on_its_inner_pages', async () => {
    expect(current((await render('/mapa/pueblo')).links)).toEqual([null, 'page'])
  })

  it('test_the_current_destination_has_three_cues_and_the_others_none', async () => {
    const [home, places] = (await render('/')).links.map((link) => link.classList)

    for (const cue of ['bg-accent-soft', 'text-accent', 'font-bold']) {
      expect([home.contains(cue), places.contains(cue)]).toEqual([true, false])
    }
    expect(places.contains('text-ink-2')).toBe(true)
  })

  it('test_each_destination_is_a_pill_as_tall_as_a_finger_needs_that_can_be_found_by_its_id', async () => {
    const { host, links } = await render('/')

    expect(links.every((link) => link.classList.contains('min-h-[62px]'))).toBe(true)
    expect(host.querySelector('[data-testid="nav.places"]')).toBe(links[1])
  })

  it('test_the_bar_is_paper_with_round_top_corners_over_the_safe_area', async () => {
    const { host } = await render('/')

    expect(host.classList).toContain('bg-surface-1')
    expect(host.classList).toContain('rounded-t-lg')
    expect(host.className).toContain('pb-[env(safe-area-inset-bottom)]')
  })
})
